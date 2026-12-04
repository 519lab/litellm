import json
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass
from typing import Final

from litellm.proxy._types import LitellmUserRoles, UserAPIKeyAuth

_ADMIN_VIEW_ROLES: Final = frozenset({LitellmUserRoles.PROXY_ADMIN, LitellmUserRoles.PROXY_ADMIN_VIEW_ONLY})
_INTERNAL_USER_ROLES: Final = frozenset({LitellmUserRoles.INTERNAL_USER, LitellmUserRoles.INTERNAL_USER_VIEW_ONLY})


@dataclass(frozen=True, slots=True)
class AllRows:
    pass


@dataclass(frozen=True, slots=True)
class OwnedRows:
    user_id: str | None
    team_ids: tuple[str, ...] = ()


ReadScope = AllRows | OwnedRows

PermittedTeamLookup = Callable[[UserAPIKeyAuth], Awaitable[Sequence[str]]]


async def resolve_spend_log_read_scope(auth: UserAPIKeyAuth, permitted_team_lookup: PermittedTeamLookup) -> ReadScope:
    if auth.user_role in _ADMIN_VIEW_ROLES:
        return AllRows()
    if auth.user_role not in _INTERNAL_USER_ROLES or auth.user_id is None:
        return OwnedRows(auth.user_id)
    return OwnedRows(auth.user_id, tuple(await permitted_team_lookup(auth)))


def read_scope_bind_params(scope: ReadScope) -> tuple[bool, str | None, str]:
    match scope:
        case AllRows():
            return (True, None, "[]")
        case OwnedRows(user_id=user_id, team_ids=team_ids):
            return (False, user_id, json.dumps(list(team_ids)))
