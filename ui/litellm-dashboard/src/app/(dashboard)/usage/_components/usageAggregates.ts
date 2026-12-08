import type { DailyData, SpendMetrics } from "@/components/UsagePage/types";

export interface UsageRow<M> {
  key: string;
  metadata: M;
  spend: number;
  requests: number;
  successful_requests: number;
  failed_requests: number;
  tokens: number;
}

type MetricEntry<M> = { metrics: Partial<SpendMetrics>; metadata: M };
type BreakdownPicker<M> = (day: DailyData) => Readonly<Record<string, MetricEntry<M>>> | undefined;

const addMetrics = <M>(row: UsageRow<M>, metrics: Partial<SpendMetrics>): UsageRow<M> => ({
  ...row,
  spend: row.spend + (metrics.spend ?? 0),
  requests: row.requests + (metrics.api_requests ?? 0),
  successful_requests: row.successful_requests + (metrics.successful_requests ?? 0),
  failed_requests: row.failed_requests + (metrics.failed_requests ?? 0),
  tokens: row.tokens + (metrics.total_tokens ?? 0),
});

const emptyRow = <M>(key: string, metadata: M): UsageRow<M> => ({
  key,
  metadata,
  spend: 0,
  requests: 0,
  successful_requests: 0,
  failed_requests: 0,
  tokens: 0,
});

export const sumBreakdown = <M>(results: readonly DailyData[], pick: BreakdownPicker<M>): UsageRow<M>[] => {
  const entries = results.flatMap((day) => Object.entries(pick(day) ?? {}));
  const totals = entries.reduce(
    (acc, [key, entry]) => acc.set(key, addMetrics(acc.get(key) ?? emptyRow(key, entry.metadata), entry.metrics)),
    new Map<string, UsageRow<M>>(),
  );
  return [...totals.values()];
};

export const bySpend = <T extends { spend: number }>(rows: readonly T[]): T[] =>
  [...rows].sort((a, b) => b.spend - a.spend);

export const topBySpend = <T extends { spend: number }>(rows: readonly T[], limit: number): T[] =>
  bySpend(rows).slice(0, limit);

const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (n: number): string => String(n).padStart(2, "0");

export const isoDay = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const daysInRange = (from: Date, to: Date): string[] => {
  const first = startOfDay(from);
  const count = Math.max(0, Math.round((startOfDay(to).getTime() - first.getTime()) / DAY_MS)) + 1;
  return Array.from({ length: count }, (_, i) =>
    isoDay(new Date(first.getFullYear(), first.getMonth(), first.getDate() + i)),
  );
};

const ZERO_METRICS: SpendMetrics = {
  spend: 0,
  prompt_tokens: 0,
  completion_tokens: 0,
  total_tokens: 0,
  api_requests: 0,
  successful_requests: 0,
  failed_requests: 0,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
};

const EMPTY_BREAKDOWN: DailyData["breakdown"] = {
  models: {},
  model_groups: {},
  mcp_servers: {},
  providers: {},
  api_keys: {},
  entities: {},
};

export const fillDailyGaps = (results: readonly DailyData[], from: Date, to: Date): DailyData[] => {
  const byDate = new Map(results.map((day) => [day.date, day]));
  return daysInRange(from, to).map(
    (date) => byDate.get(date) ?? { date, metrics: ZERO_METRICS, breakdown: EMPTY_BREAKDOWN },
  );
};

export const priorWindow = (from: Date, to: Date): { from: Date; to: Date } => {
  const days = daysInRange(from, to).length;
  const first = startOfDay(from);
  return {
    from: new Date(first.getFullYear(), first.getMonth(), first.getDate() - days),
    to: new Date(first.getFullYear(), first.getMonth(), first.getDate() - 1),
  };
};

export interface DailySummary {
  total: number;
  average: number;
  peak: { date: string; spend: number } | null;
}

export const summarizeDailySpend = (days: readonly DailyData[]): DailySummary => {
  const total = days.reduce((sum, day) => sum + day.metrics.spend, 0);
  const peak = days.reduce<DailyData | null>(
    (best, day) => (best && best.metrics.spend >= day.metrics.spend ? best : day),
    null,
  );
  return {
    total,
    average: days.length > 0 ? total / days.length : 0,
    peak: peak && peak.metrics.spend > 0 ? { date: peak.date, spend: peak.metrics.spend } : null,
  };
};
