"""
Budget alert emails: soft budget and max budget alerts sent through an injected transport.
"""

import os
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Literal, Protocol

from litellm._logging import verbose_proxy_logger
from litellm.caching.dual_cache import DualCache
from litellm.constants import EMAIL_BUDGET_ALERT_MAX_SPEND_ALERT_PERCENTAGE, EMAIL_BUDGET_ALERT_TTL
from litellm.integrations.email_templates.email_footer import EMAIL_FOOTER
from litellm.integrations.email_templates.templates import (
    MAX_BUDGET_ALERT_EMAIL_TEMPLATE,
    SOFT_BUDGET_ALERT_EMAIL_TEMPLATE,
    TEAM_SOFT_BUDGET_ALERT_EMAIL_TEMPLATE,
)
from litellm.proxy._types import CallInfo, Litellm_EntityType

BudgetAlertType = Literal[
    "token_budget",
    "user_budget",
    "soft_budget",
    "max_budget_alert",
    "team_budget",
    "organization_budget",
    "proxy_budget",
    "projected_limit_exceeded",
    "project_budget",
]


@dataclass(frozen=True, slots=True)
class OutgoingEmail:
    to: str
    subject: str
    html: str


@dataclass(frozen=True, slots=True)
class PlannedEmail:
    claim_key: str
    email: OutgoingEmail


@dataclass(frozen=True, slots=True)
class EmailBranding:
    logo_url: str
    support_contact: str
    base_url: str
    footer: str


class AlertClaims(Protocol):
    async def claim(self, key: str) -> bool: ...

    async def release(self, key: str) -> None: ...


EmailTransport = Callable[[OutgoingEmail], Awaitable[None]]
OwnerEmailLookup = Callable[[str], Awaitable[str | None]]

CLAIM_PREFIX = "budget_alert_email"


def _money(value: float) -> str:
    return f"${value:,.2f}"


def _unique(emails: tuple[str | None, ...]) -> tuple[str, ...]:
    return tuple(dict.fromkeys(e.strip() for e in emails if e and e.strip()))


def _entity_id(info: CallInfo) -> str | None:
    match info.event_group:
        case Litellm_EntityType.KEY:
            return info.token
        case Litellm_EntityType.USER:
            return info.user_id
        case Litellm_EntityType.TEAM:
            return info.team_id
        case Litellm_EntityType.ORGANIZATION:
            return info.organization_id
        case _:
            return info.token or info.user_id or info.team_id or info.organization_id


def _claim_key(info: CallInfo, alert: str, recipient: str) -> str | None:
    entity_id = _entity_id(info)
    if entity_id is None:
        return None
    return f"{CLAIM_PREFIX}:{alert}:{info.event_group.value}:{entity_id}:{recipient}"


def _max_budget_line(info: CallInfo) -> str:
    if info.max_budget is None:
        return ""
    return f"<b>Maximum Budget:</b> {_money(info.max_budget)} <br />"


def _planned(
    info: CallInfo, alert: str, recipients: tuple[str, ...], render: Callable[[str], OutgoingEmail]
) -> tuple[PlannedEmail, ...]:
    return tuple(
        PlannedEmail(claim_key=key, email=render(recipient))
        for recipient in recipients
        for key in (_claim_key(info, alert, recipient),)
        if key is not None
    )


def plan_soft_budget_emails(
    info: CallInfo, owner_email: str | None, branding: EmailBranding
) -> tuple[PlannedEmail, ...]:
    if info.soft_budget is None or info.spend < info.soft_budget:
        return ()
    alert_emails = tuple(info.alert_emails or ())
    if info.event_group == Litellm_EntityType.TEAM:
        team_name = info.team_alias or info.team_id or "your"
        return _planned(
            info,
            "soft_budget",
            _unique(alert_emails),
            lambda recipient: OutgoingEmail(
                to=recipient,
                subject=f"Budget alert: team {team_name} crossed its soft budget",
                html=TEAM_SOFT_BUDGET_ALERT_EMAIL_TEMPLATE.format(
                    email_logo_url=branding.logo_url,
                    team_alias=team_name,
                    soft_budget=_money(info.soft_budget or 0.0),
                    spend=_money(info.spend),
                    max_budget_info=_max_budget_line(info),
                    base_url=branding.base_url,
                    email_support_contact=branding.support_contact,
                    email_footer=branding.footer,
                ),
            ),
        )
    return _planned(
        info,
        "soft_budget",
        _unique((owner_email, *alert_emails)),
        lambda recipient: OutgoingEmail(
            to=recipient,
            subject=f"Budget alert: soft budget of {_money(info.soft_budget or 0.0)} crossed",
            html=SOFT_BUDGET_ALERT_EMAIL_TEMPLATE.format(
                email_logo_url=branding.logo_url,
                recipient_email=recipient,
                soft_budget=_money(info.soft_budget or 0.0),
                spend=_money(info.spend),
                max_budget_info=_max_budget_line(info),
                base_url=branding.base_url,
                email_support_contact=branding.support_contact,
                email_footer=branding.footer,
            ),
        ),
    )


def _crossed_thresholds(info: CallInfo, default_fraction: float) -> tuple[tuple[int, tuple[str, ...]], ...]:
    max_budget = info.max_budget
    if max_budget is None or max_budget <= 0 or info.spend >= max_budget:
        return ()
    if not info.max_budget_alert_emails:
        if info.spend < max_budget * default_fraction:
            return ()
        return ((round(default_fraction * 100), ()),)
    numeric = sorted(
        (
            (int(pct), _unique(tuple(recipients)))
            for pct, recipients in info.max_budget_alert_emails.items()
            if pct.isdigit()
        ),
        key=lambda item: item[0],
    )
    return tuple((pct, recipients) for pct, recipients in numeric if info.spend >= max_budget * pct / 100)


def plan_max_budget_emails(
    info: CallInfo, owner_email: str | None, branding: EmailBranding, default_fraction: float
) -> tuple[PlannedEmail, ...]:
    max_budget = info.max_budget or 0.0
    return tuple(
        planned
        for pct, recipients in _crossed_thresholds(info, default_fraction)
        for planned in _planned(
            info,
            f"max_budget_alert:{pct}",
            recipients if info.max_budget_alert_emails else _unique((owner_email,)),
            lambda recipient, pct=pct: OutgoingEmail(
                to=recipient,
                subject=f"Budget alert: {pct}% of maximum budget reached",
                html=MAX_BUDGET_ALERT_EMAIL_TEMPLATE.format(
                    email_logo_url=branding.logo_url,
                    recipient_email=recipient,
                    percentage=pct,
                    spend=_money(info.spend),
                    max_budget=_money(max_budget),
                    alert_threshold=_money(max_budget * pct / 100),
                    base_url=branding.base_url,
                    email_support_contact=branding.support_contact,
                    email_footer=branding.footer,
                ),
            ),
        )
    )


class BudgetAlertEmailer:
    def __init__(
        self,
        transport: EmailTransport,
        claims: AlertClaims,
        owner_email_lookup: OwnerEmailLookup,
        branding: EmailBranding,
        default_max_budget_fraction: float,
    ) -> None:
        self._transport = transport
        self._claims = claims
        self._owner_email_lookup = owner_email_lookup
        self._branding = branding
        self._default_max_budget_fraction = default_max_budget_fraction

    async def _owner_email(self, info: CallInfo) -> str | None:
        if info.user_email:
            return info.user_email
        if info.user_id is None:
            return None
        return await self._owner_email_lookup(info.user_id)

    async def _plan(self, type: BudgetAlertType, info: CallInfo) -> tuple[PlannedEmail, ...]:
        match type:
            case "soft_budget":
                return plan_soft_budget_emails(info, await self._owner_email(info), self._branding)
            case "max_budget_alert":
                return plan_max_budget_emails(
                    info, await self._owner_email(info), self._branding, self._default_max_budget_fraction
                )
            case _:
                return ()

    async def _send_once(self, planned: PlannedEmail) -> bool:
        if not await self._claims.claim(planned.claim_key):
            return False
        try:
            await self._transport(planned.email)
        except (OSError, ValueError) as e:
            await self._claims.release(planned.claim_key)
            verbose_proxy_logger.warning("Budget alert email to %s failed: %s", planned.email.to, e)
            return False
        return True

    async def budget_alerts(self, type: BudgetAlertType, user_info: CallInfo) -> int:
        planned = await self._plan(type, user_info)
        sent = tuple([await self._send_once(p) for p in planned])
        return sum(sent)


class DualCacheAlertClaims:
    def __init__(self, cache: DualCache, ttl_seconds: int) -> None:
        self._cache = cache
        self._ttl_seconds = ttl_seconds

    async def claim(self, key: str) -> bool:
        count = await self._cache.async_increment_cache(key=key, value=1, ttl=self._ttl_seconds)
        return count is None or count <= 1

    async def release(self, key: str) -> None:
        await self._cache.async_delete_cache(key)


async def lookup_user_email(user_id: str) -> str | None:
    from litellm.proxy.proxy_server import prisma_client
    from litellm.repositories.user_repository import UserRepository

    if prisma_client is None:
        return None
    user = await UserRepository(prisma_client).find_by_id(user_id)
    return user.user_email if user is not None else None


async def smtp_transport(email: OutgoingEmail) -> None:
    from litellm.proxy.utils import deliver_email

    await deliver_email(receiver_email=email.to, subject=email.subject, html=email.html)


def branding_from_env() -> EmailBranding:
    from litellm.integrations.email_alerting import LITELLM_LOGO_URL, LITELLM_SUPPORT_CONTACT

    return EmailBranding(
        logo_url=os.getenv("SMTP_SENDER_LOGO") or os.getenv("EMAIL_LOGO_URL") or LITELLM_LOGO_URL,
        support_contact=os.getenv("EMAIL_SUPPORT_CONTACT") or LITELLM_SUPPORT_CONTACT,
        base_url=os.getenv("PROXY_BASE_URL") or "http://0.0.0.0:4000",
        footer=EMAIL_FOOTER,
    )


def build_smtp_budget_alert_emailer(cache: DualCache) -> BudgetAlertEmailer | None:
    if not os.getenv("SMTP_HOST"):
        return None
    return BudgetAlertEmailer(
        transport=smtp_transport,
        claims=DualCacheAlertClaims(cache=cache, ttl_seconds=EMAIL_BUDGET_ALERT_TTL),
        owner_email_lookup=lookup_user_email,
        branding=branding_from_env(),
        default_max_budget_fraction=EMAIL_BUDGET_ALERT_MAX_SPEND_ALERT_PERCENTAGE,
    )
