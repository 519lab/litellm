import type { DailyData } from "@/components/UsagePage/types";

export interface UsageTotals {
  spend: number;
  requests: number;
  successfulRequests: number;
  failedRequests: number;
  tokens: number;
  promptTokens: number;
  completionTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

const numberOrZero = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

export const readUsageTotals = (metadata: Record<string, unknown>): UsageTotals => ({
  spend: numberOrZero(metadata.total_spend),
  requests: numberOrZero(metadata.total_api_requests),
  successfulRequests: numberOrZero(metadata.total_successful_requests),
  failedRequests: numberOrZero(metadata.total_failed_requests),
  tokens: numberOrZero(metadata.total_tokens),
  promptTokens: numberOrZero(metadata.total_prompt_tokens),
  completionTokens: numberOrZero(metadata.total_completion_tokens),
  cacheReadTokens: numberOrZero(metadata.total_cache_read_input_tokens),
  cacheWriteTokens: numberOrZero(metadata.total_cache_creation_input_tokens),
});

export type Change = { kind: "none" } | { kind: "percent"; value: number } | { kind: "points"; value: number };

const NONE: Change = { kind: "none" };

export const errorRate = (requests: number, failed: number): number => (requests > 0 ? (failed / requests) * 100 : 0);

export const averageCost = (spend: number, requests: number): number => (requests > 0 ? spend / requests : 0);

export const percentChange = (current: number, previous: number): Change =>
  previous > 0 ? { kind: "percent", value: ((current - previous) / previous) * 100 } : NONE;

export interface PeriodChanges {
  spend: Change;
  requests: Change;
  errorRate: Change;
  averageCost: Change;
}

const NO_CHANGES: PeriodChanges = { spend: NONE, requests: NONE, errorRate: NONE, averageCost: NONE };

export const periodChanges = (current: UsageTotals, previous: UsageTotals | null): PeriodChanges => {
  if (previous === null || previous.requests === 0) return NO_CHANGES;
  return {
    spend: percentChange(current.spend, previous.spend),
    requests: percentChange(current.requests, previous.requests),
    errorRate: {
      kind: "points",
      value:
        errorRate(current.requests, current.failedRequests) - errorRate(previous.requests, previous.failedRequests),
    },
    averageCost: percentChange(
      averageCost(current.spend, current.requests),
      averageCost(previous.spend, previous.requests),
    ),
  };
};

export interface DailySeries {
  spend: number[];
  requests: number[];
  errorRate: number[];
  averageCost: number[];
}

export const dailySeries = (days: readonly DailyData[]): DailySeries => ({
  spend: days.map((day) => day.metrics.spend),
  requests: days.map((day) => day.metrics.api_requests),
  errorRate: days.map((day) => errorRate(day.metrics.api_requests, day.metrics.failed_requests)),
  averageCost: days.map((day) => averageCost(day.metrics.spend, day.metrics.api_requests)),
});
