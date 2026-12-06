import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from functools import cache
from typing import Annotated, Never, assert_never

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import TypeAdapter, ValidationError

from litellm._logging import verbose_proxy_logger
from litellm.caching.in_memory_cache import InMemoryCache
from litellm.constants import PROXY_BATCH_WRITE_JITTER_SECONDS
from litellm.proxy.auth.user_api_key_auth import user_api_key_auth
from litellm.proxy.spend_tracking.live_activity import (
    MAX_WINDOW_SECONDS,
    MIN_WINDOW_SECONDS,
    InvalidWindow,
    LiveWindow,
    plan_window,
    summarize,
    unavailable,
)
from litellm.proxy.utils import PrismaClient
from litellm.types.proxy.live_activity_endpoints import LiveActivityResponse, LiveActivityRow

router = APIRouter()

MEMO_TTL_SECONDS = 5

_ROWS = TypeAdapter(tuple[LiveActivityRow, ...])

_BUCKET_COUNTS_SQL = """
SELECT
    floor(extract(epoch FROM "startTime") / $3)::bigint AS bucket,
    COUNT(*)::bigint AS requests,
    COUNT(*) FILTER (WHERE status = 'failure')::bigint AS failures
FROM "LiteLLM_SpendLogs"
WHERE "startTime" >= ($1::timestamptz AT TIME ZONE 'UTC')
  AND "startTime" <  ($2::timestamptz AT TIME ZONE 'UTC')
GROUP BY 1
"""


@dataclass(frozen=True, slots=True)
class FetchFailed:
    reason: str


RowFetcher = Callable[[LiveWindow], Awaitable[tuple[LiveActivityRow, ...] | FetchFailed]]


@dataclass(frozen=True, slots=True)
class LiveActivityDeps:
    fetch_rows: RowFetcher | None
    memo: InMemoryCache
    now: Callable[[], float]
    lag_seconds: int


def prisma_row_fetcher(prisma_client: PrismaClient) -> RowFetcher:
    async def fetch(window: LiveWindow) -> tuple[LiveActivityRow, ...] | FetchFailed:
        try:
            rows = await prisma_client.db.query_raw(_BUCKET_COUNTS_SQL, window.start, window.end, window.bucket_seconds)
        except Exception as exc:
            return FetchFailed(reason=type(exc).__name__)
        try:
            return _ROWS.validate_python(rows or ())
        except ValidationError:
            return FetchFailed(reason="unexpected row shape")

    return fetch


@cache
def _memo() -> InMemoryCache:
    return InMemoryCache(max_size_in_memory=64, default_ttl=MEMO_TTL_SECONDS)


def build_live_activity_deps(
    prisma_client: PrismaClient | None,
    disable_spend_logs: bool,
    batch_write_at: int,
    memo: InMemoryCache,
    now: Callable[[], float],
) -> LiveActivityDeps:
    return LiveActivityDeps(
        fetch_rows=None if prisma_client is None or disable_spend_logs else prisma_row_fetcher(prisma_client),
        memo=memo,
        now=now,
        lag_seconds=batch_write_at + PROXY_BATCH_WRITE_JITTER_SECONDS,
    )


def get_live_activity_deps() -> LiveActivityDeps:
    from litellm.proxy import proxy_server

    return build_live_activity_deps(
        prisma_client=proxy_server.prisma_client,
        disable_spend_logs=bool(proxy_server.disable_spend_logs),
        batch_write_at=int(proxy_server.proxy_batch_write_at),
        memo=_memo(),
        now=time.time,
    )


def _raise_public(failure: InvalidWindow | FetchFailed) -> Never:
    match failure:
        case InvalidWindow(message=message):
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail={"error": message})
        case FetchFailed(reason=reason):
            verbose_proxy_logger.error("live activity query failed: %s", reason)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={"error": "Live activity is temporarily unavailable"},
            )
        case _:
            assert_never(failure)


@router.get(
    "/global/activity/live",
    tags=["Budget & Spend Tracking"],
    dependencies=[Depends(user_api_key_auth)],
    response_model=LiveActivityResponse,
)
async def get_live_activity(
    deps: Annotated[LiveActivityDeps, Depends(get_live_activity_deps)],
    window_seconds: Annotated[
        int,
        Query(ge=MIN_WINDOW_SECONDS, le=MAX_WINDOW_SECONDS, description="Length of the trailing window, in seconds"),
    ] = 60,
    bucket_seconds: Annotated[
        int,
        Query(ge=1, le=MAX_WINDOW_SECONDS, description="Width of each bucket in the returned series, in seconds"),
    ] = 10,
) -> LiveActivityResponse:
    """
    Proxy-wide request rate over a trailing window, read from spend logs.

    The window ends `lag_seconds` before now, because spend logs are written in batches every
    `proxy_batch_write_at` seconds. Returns `available: false` when spend logs are disabled or
    no database is connected.
    """
    window = plan_window(deps.now(), window_seconds, bucket_seconds, deps.lag_seconds)
    if isinstance(window, InvalidWindow):
        _raise_public(window)
    if deps.fetch_rows is None:
        return unavailable(window)

    memo_key = f"live_activity:{window_seconds}:{bucket_seconds}"
    memoized = deps.memo.get_cache(memo_key)
    if isinstance(memoized, LiveActivityResponse):
        return memoized

    rows = await deps.fetch_rows(window)
    if isinstance(rows, FetchFailed):
        _raise_public(rows)
    response = summarize(window, rows)
    deps.memo.set_cache(memo_key, response, ttl=MEMO_TTL_SECONDS)
    return response
