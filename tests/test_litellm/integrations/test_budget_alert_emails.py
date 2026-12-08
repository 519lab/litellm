from typing import Dict, List, Optional, Tuple

import pytest

from litellm.caching.dual_cache import DualCache
from litellm.integrations.budget_alert_emails import (
    BudgetAlertEmailer,
    DualCacheAlertClaims,
    EmailBranding,
    OutgoingEmail,
    build_smtp_budget_alert_emailer,
)
from litellm.proxy._types import CallInfo, Litellm_EntityType

BRANDING = EmailBranding(
    logo_url="https://logo.invalid/l.png",
    support_contact="help@support.invalid",
    base_url="https://proxy.invalid",
    footer="<footer/>",
)


class RecordingTransport:
    def __init__(self, fail_times: int = 0) -> None:
        self.sent: List[OutgoingEmail] = []
        self.fail_times = fail_times

    async def __call__(self, email: OutgoingEmail) -> None:
        if self.fail_times > 0:
            self.fail_times -= 1
            raise ConnectionError("smtp down")
        self.sent.append(email)


class UserDirectory:
    def __init__(self, emails: Dict[str, str]) -> None:
        self.emails = emails
        self.lookups: List[str] = []

    async def __call__(self, user_id: str) -> Optional[str]:
        self.lookups.append(user_id)
        return self.emails.get(user_id)


def make_emailer(
    transport: RecordingTransport, directory: Optional[UserDirectory] = None
) -> BudgetAlertEmailer:
    return BudgetAlertEmailer(
        transport=transport,
        claims=DualCacheAlertClaims(cache=DualCache(), ttl_seconds=60),
        owner_email_lookup=directory or UserDirectory({}),
        branding=BRANDING,
        default_max_budget_fraction=0.8,
    )


def key_info(**overrides) -> CallInfo:
    base = dict(
        token="hashed-key-1",
        spend=6.0,
        soft_budget=5.0,
        max_budget=10.0,
        user_id="user-1",
        event_group=Litellm_EntityType.KEY,
    )
    return CallInfo(**{**base, **overrides})


def recipients(transport: RecordingTransport) -> Tuple[str, ...]:
    return tuple(e.to for e in transport.sent)


@pytest.mark.asyncio
async def test_soft_budget_emails_owner_and_alert_emails_once_each():
    transport = RecordingTransport()
    emailer = make_emailer(transport, UserDirectory({"user-1": "owner@corp.invalid"}))
    info = key_info(alert_emails=["ops@corp.invalid", "owner@corp.invalid"])

    first = await emailer.budget_alerts("soft_budget", info)
    second = await emailer.budget_alerts("soft_budget", info)

    assert (first, second) == (2, 0)
    assert recipients(transport) == ("owner@corp.invalid", "ops@corp.invalid")
    owner_mail = transport.sent[0]
    assert "$5.00" in owner_mail.subject
    assert "owner@corp.invalid" in owner_mail.html
    assert "$6.00" in owner_mail.html
    assert "<b>Maximum Budget:</b> $10.00" in owner_mail.html
    assert "https://proxy.invalid" in owner_mail.html
    assert "help@support.invalid" in owner_mail.html


@pytest.mark.asyncio
async def test_soft_budget_prefers_user_email_on_call_info_over_lookup():
    transport = RecordingTransport()
    directory = UserDirectory({"user-1": "stale@corp.invalid"})
    emailer = make_emailer(transport, directory)

    await emailer.budget_alerts("soft_budget", key_info(user_email="fresh@corp.invalid"))

    assert recipients(transport) == ("fresh@corp.invalid",)
    assert directory.lookups == []


@pytest.mark.asyncio
async def test_soft_budget_under_threshold_sends_nothing():
    transport = RecordingTransport()
    emailer = make_emailer(transport, UserDirectory({"user-1": "owner@corp.invalid"}))

    sent = await emailer.budget_alerts("soft_budget", key_info(spend=4.99))

    assert sent == 0
    assert transport.sent == []


@pytest.mark.asyncio
async def test_team_soft_budget_goes_only_to_team_alert_emails():
    transport = RecordingTransport()
    emailer = make_emailer(transport, UserDirectory({"user-1": "owner@corp.invalid"}))
    info = CallInfo(
        spend=20.0,
        soft_budget=15.0,
        team_id="team-9",
        team_alias="research",
        user_id="user-1",
        event_group=Litellm_EntityType.TEAM,
        alert_emails=["lead@corp.invalid"],
    )

    await emailer.budget_alerts("soft_budget", info)

    assert recipients(transport) == ("lead@corp.invalid",)
    assert "research" in transport.sent[0].subject
    assert "research team member" in transport.sent[0].html


@pytest.mark.asyncio
async def test_dedupe_is_per_entity():
    transport = RecordingTransport()
    emailer = make_emailer(transport, UserDirectory({"user-1": "owner@corp.invalid"}))

    await emailer.budget_alerts("soft_budget", key_info(token="key-a"))
    await emailer.budget_alerts("soft_budget", key_info(token="key-b"))

    assert recipients(transport) == ("owner@corp.invalid", "owner@corp.invalid")


@pytest.mark.asyncio
async def test_failed_send_releases_claim_so_next_alert_retries():
    transport = RecordingTransport(fail_times=1)
    emailer = make_emailer(transport, UserDirectory({"user-1": "owner@corp.invalid"}))

    first = await emailer.budget_alerts("soft_budget", key_info())
    second = await emailer.budget_alerts("soft_budget", key_info())

    assert (first, second) == (0, 1)
    assert recipients(transport) == ("owner@corp.invalid",)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("spend", "expected"),
    [(7.99, 0), (8.0, 1), (9.5, 1), (10.0, 0)],
)
async def test_default_max_budget_alert_fires_between_threshold_and_max(spend, expected):
    transport = RecordingTransport()
    emailer = make_emailer(transport, UserDirectory({"user-1": "owner@corp.invalid"}))

    sent = await emailer.budget_alerts("max_budget_alert", key_info(spend=spend))

    assert sent == expected
    if expected:
        assert transport.sent[0].subject == "Budget alert: 80% of maximum budget reached"
        assert "$8.00" in transport.sent[0].html


@pytest.mark.asyncio
async def test_multi_threshold_alerts_send_each_crossed_threshold_in_numeric_order():
    transport = RecordingTransport()
    emailer = make_emailer(transport, UserDirectory({"user-1": "owner@corp.invalid"}))
    info = key_info(
        spend=6.0,
        max_budget_alert_emails={
            "50": ["b@corp.invalid"],
            "9": ["a@corp.invalid"],
            "75": ["c@corp.invalid"],
            "bogus": ["x@corp.invalid"],
        },
    )

    first = await emailer.budget_alerts("max_budget_alert", info)
    again = await emailer.budget_alerts("max_budget_alert", info)
    later = await emailer.budget_alerts("max_budget_alert", info.model_copy(update={"spend": 8.0}))

    assert (first, again, later) == (2, 0, 1)
    assert [e.subject for e in transport.sent] == [
        "Budget alert: 9% of maximum budget reached",
        "Budget alert: 50% of maximum budget reached",
        "Budget alert: 75% of maximum budget reached",
    ]
    assert recipients(transport) == ("a@corp.invalid", "b@corp.invalid", "c@corp.invalid")


@pytest.mark.asyncio
async def test_unhandled_alert_types_send_nothing_and_skip_lookup():
    transport = RecordingTransport()
    directory = UserDirectory({"user-1": "owner@corp.invalid"})
    emailer = make_emailer(transport, directory)

    sent = await emailer.budget_alerts("user_budget", key_info())

    assert sent == 0
    assert directory.lookups == []


@pytest.mark.asyncio
async def test_alert_without_entity_id_is_not_sent():
    transport = RecordingTransport()
    emailer = make_emailer(transport)

    sent = await emailer.budget_alerts("soft_budget", key_info(token=None, user_email="o@corp.invalid"))

    assert sent == 0


@pytest.mark.asyncio
async def test_dual_cache_claims_claim_once_until_released():
    claims = DualCacheAlertClaims(cache=DualCache(), ttl_seconds=60)

    results = (await claims.claim("k"), await claims.claim("k"))
    await claims.release("k")
    after_release = await claims.claim("k")

    assert results == (True, False)
    assert after_release is True


def test_builder_requires_smtp_host(monkeypatch):
    monkeypatch.delenv("SMTP_HOST", raising=False)
    assert build_smtp_budget_alert_emailer(cache=DualCache()) is None
    monkeypatch.setenv("SMTP_HOST", "smtp.invalid")
    assert isinstance(build_smtp_budget_alert_emailer(cache=DualCache()), BudgetAlertEmailer)


@pytest.mark.asyncio
async def test_multi_threshold_100_percent_alert_fires_when_budget_is_reached():
    transport = RecordingTransport()
    emailer = make_emailer(transport)
    info = key_info(spend=10.0, max_budget_alert_emails={"100": ["finance@corp.invalid"]})

    sent = await emailer.budget_alerts("max_budget_alert", info)

    assert sent == 1
    assert transport.sent[0].subject == "Budget alert: 100% of maximum budget reached"
