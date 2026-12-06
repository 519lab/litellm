import { $api } from "@/lib/http/api";
import { ApiError } from "@/lib/http/client";
import { globalSpendSchema, latestHealthSchema, monthToDate } from "./telemetry";

const LIVE_POLL_MS = 5_000;
const HEALTH_REFRESH_MS = 60_000;
const SPEND_STALE_MS = 60_000;

const isAuthFailure = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 401 || error.status === 403);

const pollEvery =
  (intervalMs: number) =>
  (query: { state: { error: unknown } }): number | false =>
    isAuthFailure(query.state.error) ? false : intervalMs;

const LIVE_QUERY = { params: { query: { window_seconds: 60, bucket_seconds: 5 } } };
const LIVE_OPTIONS = {
  refetchInterval: pollEvery(LIVE_POLL_MS),
  refetchIntervalInBackground: false,
  retry: false,
} as const;
const SPEND_OPTIONS = { staleTime: SPEND_STALE_MS, retry: false } as const;
const HEALTH_OPTIONS = {
  staleTime: HEALTH_REFRESH_MS,
  refetchInterval: pollEvery(HEALTH_REFRESH_MS),
  refetchIntervalInBackground: false,
  retry: false,
} as const;

export const useLiveActivity = (enabled: boolean) =>
  $api.useQuery("get", "/global/activity/live", LIVE_QUERY, { ...LIVE_OPTIONS, enabled });

export const useMonthSpend = (enabled: boolean, now: Date) => {
  const query = { ...monthToDate(now), timezone: now.getTimezoneOffset() };
  return $api.useQuery(
    "get",
    "/user/daily/activity/aggregated",
    { params: { query } },
    { ...SPEND_OPTIONS, enabled, select: (data) => data.metadata?.total_spend ?? 0 },
  );
};

export const useProxyBudget = (enabled: boolean) =>
  $api.useQuery(
    "get",
    "/global/spend",
    {},
    { ...SPEND_OPTIONS, enabled, select: (data) => globalSpendSchema.safeParse(data).data?.max_budget ?? null },
  );

export const useLatestHealth = (enabled: boolean) =>
  $api.useQuery(
    "get",
    "/health/latest",
    {},
    { ...HEALTH_OPTIONS, enabled, select: (data) => latestHealthSchema.safeParse(data).data ?? null },
  );
