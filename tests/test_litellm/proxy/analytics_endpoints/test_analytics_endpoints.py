from unittest.mock import AsyncMock, MagicMock

import pytest

from litellm.proxy._types import LitellmUserRoles, UserAPIKeyAuth
from litellm.proxy.analytics_endpoints.analytics_endpoints import get_global_activity


@pytest.mark.parametrize(
    ("auth", "team_ids", "expected_scope"),
    [
        (UserAPIKeyAuth(user_role=LitellmUserRoles.PROXY_ADMIN_VIEW_ONLY, user_id="admin"), (), (True, None, "[]")),
        (
            UserAPIKeyAuth(user_role=LitellmUserRoles.INTERNAL_USER_VIEW_ONLY, user_id="alice"),
            ("team-a",),
            (False, "alice", '["team-a"]'),
        ),
        (UserAPIKeyAuth(user_role=None, user_id=None), ("team-a",), (False, None, "[]")),
    ],
)
@pytest.mark.asyncio
async def test_cache_hits_activity_is_scoped_to_the_caller(monkeypatch, auth, team_ids, expected_scope):
    prisma_client = MagicMock()
    prisma_client.db.query_raw = AsyncMock(return_value=[{"api_key": "k", "total_rows": 1}])
    monkeypatch.setattr("litellm.proxy.proxy_server.prisma_client", prisma_client)
    monkeypatch.setattr(
        "litellm.proxy.spend_tracking.spend_management_endpoints._get_permitted_team_ids_for_spend_logs",
        AsyncMock(return_value=list(team_ids)),
    )

    result = await get_global_activity(start_date="2026-01-01", end_date="2026-01-02", user_api_key_dict=auth)

    assert result == [{"api_key": "k", "total_rows": 1}]
    sql, _start, _end, *scope = prisma_client.db.query_raw.call_args.args
    assert 'sl."user" = $4' in sql
    assert tuple(scope) == expected_scope
