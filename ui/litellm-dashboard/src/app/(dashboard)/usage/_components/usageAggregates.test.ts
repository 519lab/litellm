import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DailyData, SpendMetrics } from "@/components/UsagePage/types";
import {
  daysInRange,
  fillDailyGaps,
  priorWindow,
  sumBreakdown,
  summarizeDailySpend,
  topBySpend,
} from "./usageAggregates";

const metrics = (partial: Partial<SpendMetrics>): SpendMetrics => ({
  spend: 0,
  prompt_tokens: 0,
  completion_tokens: 0,
  total_tokens: 0,
  api_requests: 0,
  successful_requests: 0,
  failed_requests: 0,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
  ...partial,
});

const entry = (partial: Partial<SpendMetrics>) => ({ metrics: metrics(partial), metadata: {}, api_key_breakdown: {} });

const day = (date: string, models: DailyData["breakdown"]["models"], spend = 0): DailyData => ({
  date,
  metrics: metrics({ spend }),
  breakdown: { models, model_groups: {}, mcp_servers: {}, providers: {}, api_keys: {}, entities: {} },
});

describe("sumBreakdown", () => {
  it("sums every metric per key across days and keeps the first metadata seen", () => {
    const a1: Partial<SpendMetrics> = {
      spend: 1.5,
      api_requests: 3,
      successful_requests: 2,
      failed_requests: 1,
      total_tokens: 30,
    };
    const b1: Partial<SpendMetrics> = { spend: 0.25, api_requests: 1, successful_requests: 1, total_tokens: 5 };
    const a2: Partial<SpendMetrics> = { spend: 2, api_requests: 4, successful_requests: 4, total_tokens: 40 };
    const results = [day("2026-12-01", { a: entry(a1), b: entry(b1) }), day("2026-12-02", { a: entry(a2) })];
    const rows = sumBreakdown(results, (d) => d.breakdown.models);
    expect(rows).toEqual([
      { key: "a", metadata: {}, spend: 3.5, requests: 7, successful_requests: 6, failed_requests: 1, tokens: 70 },
      { key: "b", metadata: {}, spend: 0.25, requests: 1, successful_requests: 1, failed_requests: 0, tokens: 5 },
    ]);
  });

  it("treats missing metric fields and missing breakdowns as zero", () => {
    const sparse = { metrics: { spend: 1 }, metadata: { alias: "x" } };
    const results = [day("2026-12-01", {}), day("2026-12-02", {})];
    const rows = sumBreakdown(results, (d) => (d.date === "2026-12-02" ? { k: sparse } : undefined));
    expect(rows).toEqual([
      {
        key: "k",
        metadata: { alias: "x" },
        spend: 1,
        requests: 0,
        successful_requests: 0,
        failed_requests: 0,
        tokens: 0,
      },
    ]);
  });
});

describe("topBySpend", () => {
  it("sorts descending by spend and limits without mutating the input", () => {
    const rows = [{ spend: 1 }, { spend: 3 }, { spend: 2 }];
    expect(topBySpend(rows, 2)).toEqual([{ spend: 3 }, { spend: 2 }]);
    expect(rows.map((r) => r.spend)).toEqual([1, 3, 2]);
  });
});

describe("daysInRange", () => {
  it("lists each local calendar day inclusive of both ends", () => {
    expect(daysInRange(new Date(2026, 10, 29, 18), new Date(2026, 11, 2, 9))).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
  });

  it("returns a single day when from and to fall on the same day", () => {
    expect(daysInRange(new Date(2026, 11, 6, 1), new Date(2026, 11, 6, 23))).toEqual(["2026-12-06"]);
  });
});

describe("daysInRange across a daylight saving change", () => {
  const originalZone = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = "America/New_York";
  });
  afterAll(() => {
    process.env.TZ = originalZone;
  });

  it("counts calendar days on both sides of the clock change", () => {
    expect(new Date(2026, 2, 7).getTimezoneOffset()).not.toBe(new Date(2026, 2, 10).getTimezoneOffset());
    expect(daysInRange(new Date(2026, 2, 7), new Date(2026, 2, 10))).toEqual([
      "2026-03-07",
      "2026-03-08",
      "2026-03-09",
      "2026-03-10",
    ]);
    expect(daysInRange(new Date(2026, 9, 31), new Date(2026, 10, 3))).toEqual([
      "2026-10-31",
      "2026-11-01",
      "2026-11-02",
      "2026-11-03",
    ]);
  });
});

describe("fillDailyGaps", () => {
  it("inserts zero days for dates without activity and keeps real days in order", () => {
    const real = day("2026-12-03", {}, 4);
    const filled = fillDailyGaps([real], new Date(2026, 11, 1), new Date(2026, 11, 4));
    expect(filled.map((d) => [d.date, d.metrics.spend])).toEqual([
      ["2026-12-01", 0],
      ["2026-12-02", 0],
      ["2026-12-03", 4],
      ["2026-12-04", 0],
    ]);
    expect(filled[2]).toBe(real);
  });
});

describe("priorWindow", () => {
  it("returns the same number of days ending the day before the range starts", () => {
    const from = new Date(2026, 11, 1, 15);
    const to = new Date(2026, 11, 7, 8);
    const prior = priorWindow(from, to);
    expect(daysInRange(prior.from, prior.to)).toEqual([
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
      "2026-11-30",
    ]);
  });
});

describe("summarizeDailySpend", () => {
  it("averages over every day in the range, including empty ones, and finds the peak", () => {
    const days = fillDailyGaps(
      [day("2026-12-02", {}, 6), day("2026-12-03", {}, 2)],
      new Date(2026, 11, 1),
      new Date(2026, 11, 4),
    );
    expect(summarizeDailySpend(days)).toEqual({ total: 8, average: 2, peak: { date: "2026-12-02", spend: 6 } });
  });

  it("keeps the earliest day on a tie for the peak", () => {
    const days = [day("2026-12-01", {}, 3), day("2026-12-02", {}, 3)];
    expect(summarizeDailySpend(days).peak).toEqual({ date: "2026-12-01", spend: 3 });
  });

  it("reports no peak when nothing was spent", () => {
    expect(summarizeDailySpend([day("2026-12-01", {})])).toEqual({ total: 0, average: 0, peak: null });
    expect(summarizeDailySpend([])).toEqual({ total: 0, average: 0, peak: null });
  });
});
