from dataclasses import dataclass, field
from datetime import datetime, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from litellm.caching.in_memory_cache import InMemoryCache
from litellm.proxy._types import LiteLLMRoutes, LitellmUserRoles, UserAPIKeyAuth
from litellm.proxy.auth.user_api_key_auth import user_api_key_auth
from litellm.proxy.spend_tracking.live_activity import (
    InvalidWindow,
    LiveWindow,
    plan_window,
    summarize,
)
from litellm.proxy.spend_tracking.live_activity_endpoints import (
    FetchFailed,
    LiveActivityDeps,
    build_live_activity_deps,
    get_live_activity_deps,
    prisma_row_fetcher,
    router,
)
from litellm.types.proxy.live_activity_endpoints import LiveActivityRow

NOW = 1_000_000.7
LAG = 10


def test_plan_window_ends_lag_seconds_ago_on_a_bucket_boundary():
    window = plan_window(NOW, window_seconds=60, bucket_seconds=10, lag_seconds=LAG)

    assert window == LiveWindow(start_epoch=999_930, end_epoch=999_990, bucket_seconds=10, lag_seconds=LAG)
    assert window.window_seconds == 60
    assert list(window.bucket_indexes) == [99_993, 99_994, 99_995, 99_996, 99_997, 99_998]


@pytest.mark.parametrize(
    ("window_seconds", "bucket_seconds", "message"),
    [
        (60, 7, "multiple of bucket_seconds"),
        (900, 1, "at most 60"),
    ],
)
def test_plan_window_rejects_unusable_bucket_layouts(window_seconds, bucket_seconds, message):
    result = plan_window(NOW, window_seconds, bucket_seconds, LAG)

    assert isinstance(result, InvalidWindow)
    assert message in result.message


def test_summarize_fills_empty_buckets_and_computes_rates():
    window = LiveWindow(start_epoch=999_930, end_epoch=999_990, bucket_seconds=10, lag_seconds=LAG)
    rows = (
        LiveActivityRow(bucket=99_994, requests=30, failures=3),
        LiveActivityRow(bucket=99_997, requests=30, failures=0),
        LiveActivityRow(bucket=12, requests=999, failures=999),
    )

    response = summarize(window, rows)

    assert [b.requests for b in response.buckets] == [0, 30, 0, 0, 30, 0]
    assert [b.failures for b in response.buckets] == [0, 3, 0, 0, 0, 0]
    assert response.buckets[0].start == datetime.fromtimestamp(999_930, tz=timezone.utc)
    assert response.requests == 60
    assert response.failures == 3
    assert response.requests_per_second == pytest.approx(1.0)
    assert response.error_rate == pytest.approx(0.05)
    assert response.available is True


def test_summarize_with_no_traffic_reports_zero_error_rate():
    window = LiveWindow(start_epoch=999_930, end_epoch=999_990, bucket_seconds=10, lag_seconds=LAG)

    response = summarize(window, ())

    assert response.requests == 0
    assert response.error_rate == 0.0
    assert len(response.buckets) == 6


@dataclass
class _FakeDB:
    rows: object = ()
    error: Exception | None = None
    calls: list[tuple[object, ...]] = field(default_factory=list)

    async def query_raw(self, sql: str, *params: object) -> object:
        self.calls.append(params)
        if self.error is not None:
            raise self.error
        return self.rows


@dataclass
class _FakePrisma:
    db: _FakeDB


@pytest.mark.asyncio
async def test_prisma_row_fetcher_queries_the_window_and_validates_rows():
    db = _FakeDB(rows=[{"bucket": 99_994, "requests": 4, "failures": 1}])
    window = LiveWindow(start_epoch=999_930, end_epoch=999_990, bucket_seconds=10, lag_seconds=LAG)

    rows = await prisma_row_fetcher(_FakePrisma(db=db))(window)

    assert rows == (LiveActivityRow(bucket=99_994, requests=4, failures=1),)
    assert db.calls == [(window.start, window.end, 10)]


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("db", "reason"),
    [
        (_FakeDB(error=RuntimeError("password=hunter2 leaked")), "RuntimeError"),
        (_FakeDB(rows=[{"bucket": "x"}]), "unexpected row shape"),
    ],
)
async def test_prisma_row_fetcher_returns_failures_as_values_without_error_text(db, reason):
    window = LiveWindow(start_epoch=999_930, end_epoch=999_990, bucket_seconds=10, lag_seconds=LAG)

    result = await prisma_row_fetcher(_FakePrisma(db=db))(window)

    assert result == FetchFailed(reason=reason)


@pytest.mark.parametrize(
    ("prisma", "disable_spend_logs", "can_fetch"),
    [
        (_FakePrisma(db=_FakeDB()), False, True),
        (_FakePrisma(db=_FakeDB()), True, False),
        (None, False, False),
    ],
)
def test_build_deps_only_fetches_with_a_database_and_spend_logs_on(prisma, disable_spend_logs, can_fetch):
    deps = build_live_activity_deps(
        prisma_client=prisma,
        disable_spend_logs=disable_spend_logs,
        batch_write_at=10,
        memo=InMemoryCache(),
        now=lambda: NOW,
    )

    assert (deps.fetch_rows is not None) is can_fetch


def test_build_deps_lag_covers_the_batch_writer_jitter():
    deps = build_live_activity_deps(
        prisma_client=None, disable_spend_logs=False, batch_write_at=10, memo=InMemoryCache(), now=lambda: NOW
    )

    assert deps.lag_seconds == 15


@dataclass
class _CountingFetcher:
    result: tuple[LiveActivityRow, ...] | FetchFailed = ()
    calls: int = 0

    async def __call__(self, window: LiveWindow) -> tuple[LiveActivityRow, ...] | FetchFailed:
        self.calls += 1
        return self.result


def _client(fetch_rows: _CountingFetcher | None) -> TestClient:
    app = FastAPI()
    app.include_router(router)
    deps = LiveActivityDeps(
        fetch_rows=fetch_rows,
        memo=InMemoryCache(max_size_in_memory=8, default_ttl=5),
        now=lambda: NOW,
        lag_seconds=LAG,
    )
    app.dependency_overrides[get_live_activity_deps] = lambda: deps
    app.dependency_overrides[user_api_key_auth] = lambda: UserAPIKeyAuth(user_role=LitellmUserRoles.PROXY_ADMIN)
    return TestClient(app)


def test_endpoint_returns_the_bucketed_series():
    fetcher = _CountingFetcher(result=(LiveActivityRow(bucket=99_998, requests=12, failures=6),))

    body = _client(fetcher).get("/global/activity/live").json()

    assert body["available"] is True
    assert body["window_seconds"] == 60
    assert body["lag_seconds"] == LAG
    assert body["requests"] == 12
    assert body["requests_per_second"] == pytest.approx(0.2)
    assert body["error_rate"] == pytest.approx(0.5)
    assert [b["requests"] for b in body["buckets"]] == [0, 0, 0, 0, 0, 12]


def test_endpoint_memoizes_identical_polls_but_not_different_windows():
    fetcher = _CountingFetcher()
    client = _client(fetcher)

    client.get("/global/activity/live")
    client.get("/global/activity/live")
    assert fetcher.calls == 1

    client.get("/global/activity/live", params={"window_seconds": 120})
    assert fetcher.calls == 2


def test_endpoint_reports_unavailable_when_spend_logs_are_off():
    body = _client(None).get("/global/activity/live").json()

    assert body["available"] is False
    assert body["requests"] == 0
    assert body["buckets"] == []


def test_endpoint_hides_database_failures_behind_a_503():
    response = _client(_CountingFetcher(result=FetchFailed(reason="RuntimeError"))).get("/global/activity/live")

    assert response.status_code == 503
    assert "RuntimeError" not in response.text


@pytest.mark.parametrize(
    "params",
    [
        {"window_seconds": 5},
        {"window_seconds": 901},
        {"bucket_seconds": 0},
        {"window_seconds": 60, "bucket_seconds": 7},
        {"window_seconds": 900, "bucket_seconds": 1},
    ],
)
def test_endpoint_rejects_out_of_range_parameters(params):
    fetcher = _CountingFetcher()

    response = _client(fetcher).get("/global/activity/live", params=params)

    assert response.status_code == 422
    assert fetcher.calls == 0


def test_live_activity_is_admin_only():
    assert "/global/activity/live" in LiteLLMRoutes.global_spend_tracking_routes.value
    assert "/global/activity/live" not in LiteLLMRoutes.internal_user_routes.value
