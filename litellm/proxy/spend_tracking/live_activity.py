from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timezone

from litellm.types.proxy.live_activity_endpoints import (
    LiveActivityBucket,
    LiveActivityResponse,
    LiveActivityRow,
)

MIN_WINDOW_SECONDS = 10
MAX_WINDOW_SECONDS = 900
MAX_BUCKETS = 60


@dataclass(frozen=True, slots=True)
class LiveWindow:
    start_epoch: int
    end_epoch: int
    bucket_seconds: int
    lag_seconds: int

    @property
    def window_seconds(self) -> int:
        return self.end_epoch - self.start_epoch

    @property
    def bucket_indexes(self) -> range:
        return range(self.start_epoch // self.bucket_seconds, self.end_epoch // self.bucket_seconds)

    @property
    def start(self) -> datetime:
        return datetime.fromtimestamp(self.start_epoch, tz=timezone.utc)

    @property
    def end(self) -> datetime:
        return datetime.fromtimestamp(self.end_epoch, tz=timezone.utc)


@dataclass(frozen=True, slots=True)
class InvalidWindow:
    message: str


def plan_window(
    now_epoch: float, window_seconds: int, bucket_seconds: int, lag_seconds: int
) -> LiveWindow | InvalidWindow:
    if window_seconds % bucket_seconds != 0:
        return InvalidWindow("window_seconds must be a multiple of bucket_seconds")
    if window_seconds // bucket_seconds > MAX_BUCKETS:
        return InvalidWindow(f"window_seconds / bucket_seconds must be at most {MAX_BUCKETS}")
    end_epoch = (int(now_epoch) - lag_seconds) // bucket_seconds * bucket_seconds
    return LiveWindow(
        start_epoch=end_epoch - window_seconds,
        end_epoch=end_epoch,
        bucket_seconds=bucket_seconds,
        lag_seconds=lag_seconds,
    )


def summarize(window: LiveWindow, rows: Iterable[LiveActivityRow]) -> LiveActivityResponse:
    by_bucket = {row.bucket: row for row in rows}
    buckets = tuple(
        LiveActivityBucket(
            start=datetime.fromtimestamp(index * window.bucket_seconds, tz=timezone.utc),
            requests=by_bucket[index].requests if index in by_bucket else 0,
            failures=by_bucket[index].failures if index in by_bucket else 0,
        )
        for index in window.bucket_indexes
    )
    requests = sum(bucket.requests for bucket in buckets)
    failures = sum(bucket.failures for bucket in buckets)
    return LiveActivityResponse(
        available=True,
        window_seconds=window.window_seconds,
        bucket_seconds=window.bucket_seconds,
        lag_seconds=window.lag_seconds,
        requests=requests,
        failures=failures,
        requests_per_second=requests / window.window_seconds,
        error_rate=failures / requests if requests else 0.0,
        buckets=buckets,
    )


def unavailable(window: LiveWindow) -> LiveActivityResponse:
    return LiveActivityResponse(
        available=False,
        window_seconds=window.window_seconds,
        bucket_seconds=window.bucket_seconds,
        lag_seconds=window.lag_seconds,
        requests=0,
        failures=0,
        requests_per_second=0.0,
        error_rate=0.0,
        buckets=(),
    )
