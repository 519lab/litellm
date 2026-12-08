from datetime import datetime

from pydantic import BaseModel, ConfigDict


class LiveActivityBucket(BaseModel):
    model_config = ConfigDict(frozen=True)

    start: datetime
    requests: int
    failures: int


class LiveActivityResponse(BaseModel):
    model_config = ConfigDict(frozen=True)

    available: bool
    window_seconds: int
    bucket_seconds: int
    lag_seconds: int
    requests: int
    failures: int
    requests_per_second: float
    error_rate: float
    buckets: tuple[LiveActivityBucket, ...]


class LiveActivityRow(BaseModel):
    model_config = ConfigDict(frozen=True)

    bucket: int
    requests: int
    failures: int
