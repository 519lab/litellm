import json

import pytest

from litellm.proxy._types import LitellmUserRoles, UserAPIKeyAuth
from litellm.proxy.spend_tracking.spend_log_read_scope import (
    AllRows,
    OwnedRows,
    read_scope_bind_params,
    resolve_spend_log_read_scope,
)


def _lookup_returning(team_ids):
    calls = []

    async def lookup(auth):
        calls.append(auth)
        return team_ids

    return lookup, calls


@pytest.mark.parametrize("role", [LitellmUserRoles.PROXY_ADMIN, LitellmUserRoles.PROXY_ADMIN_VIEW_ONLY])
@pytest.mark.asyncio
async def test_admin_roles_read_every_row(role):
    lookup, calls = _lookup_returning(["team-a"])

    scope = await resolve_spend_log_read_scope(UserAPIKeyAuth(user_role=role, user_id="admin"), lookup)

    assert scope == AllRows()
    assert calls == []


@pytest.mark.parametrize("role", [LitellmUserRoles.INTERNAL_USER, LitellmUserRoles.INTERNAL_USER_VIEW_ONLY])
@pytest.mark.asyncio
async def test_internal_users_read_their_rows_and_permitted_teams(role):
    lookup, calls = _lookup_returning(["team-a", "team-b"])

    scope = await resolve_spend_log_read_scope(UserAPIKeyAuth(user_role=role, user_id="alice"), lookup)

    assert scope == OwnedRows("alice", ("team-a", "team-b"))
    assert len(calls) == 1


@pytest.mark.parametrize(
    ("role", "user_id"),
    [
        (None, None),
        (None, "alice"),
        (LitellmUserRoles.INTERNAL_USER, None),
        (LitellmUserRoles.TEAM, "alice"),
        (LitellmUserRoles.CUSTOMER, "alice"),
    ],
)
@pytest.mark.asyncio
async def test_other_callers_read_only_their_own_rows(role, user_id):
    lookup, calls = _lookup_returning(["team-a"])

    scope = await resolve_spend_log_read_scope(UserAPIKeyAuth(user_role=role, user_id=user_id), lookup)

    assert scope == OwnedRows(user_id)
    assert calls == []


def test_bind_params_grant_everything_only_for_all_rows():
    assert read_scope_bind_params(AllRows()) == (True, None, "[]")
    grant_all, user_id, team_ids_json = read_scope_bind_params(OwnedRows("alice", ("team-a",)))
    assert (grant_all, user_id, json.loads(team_ids_json)) == (False, "alice", ["team-a"])
    assert read_scope_bind_params(OwnedRows(None)) == (False, None, "[]")
