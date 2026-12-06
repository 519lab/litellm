import { describe, expect, it } from "vitest";
import { formatAgo, formatPercent, formatRate, formatUsd, monthToDate, summarizeHealth } from "./telemetry";

describe("telemetry formatting", () => {
  it("formats the request rate with precision that shrinks as it grows", () => {
    expect(formatRate(0.4)).toBe("0.40");
    expect(formatRate(2.345)).toBe("2.3");
    expect(formatRate(42.6)).toBe("43");
  });

  it("keeps tiny error rates visible", () => {
    expect(formatPercent(0)).toBe("0.0%");
    expect(formatPercent(0.004)).toBe("0.40%");
    expect(formatPercent(0.125)).toBe("12.5%");
  });

  it("describes elapsed time in the largest sensible unit", () => {
    const now = 1_000_000_000;
    expect(formatAgo(now - 30_000, now)).toBe("30s ago");
    expect(formatAgo(now - 5 * 60_000, now)).toBe("5m ago");
    expect(formatAgo(now - 3 * 3_600_000, now)).toBe("3h ago");
    expect(formatAgo(now - 3 * 86_400_000, now)).toBe("3d ago");
  });

  it("shows sub-cent spend instead of rounding it to zero", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(0.000048)).toBe("< $0.0001");
    expect(formatUsd(0.0123)).toBe("$0.01");
    expect(formatUsd(1234.5)).toBe("$1,234.50");
  });

  it("spans the first of the month through today in local time", () => {
    expect(monthToDate(new Date(2026, 0, 31, 23, 30))).toEqual({ start_date: "2026-01-01", end_date: "2026-01-31" });
  });
});

describe("summarizeHealth", () => {
  it("counts a check with no timestamp as stale and lists each failing model once", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    const health = {
      latest_health_checks: {
        a: { model_name: "m1", status: "unhealthy", checked_at: null },
        b: { model_name: "m1", status: "unhealthy", checked_at: "2026-12-06T11:59:00Z" },
        c: { model_name: "m2", status: "healthy", checked_at: "2026-12-06T11:00:00Z" },
      },
    };
    const expected = {
      total: 3,
      healthy: 1,
      failing: ["m1"],
      stale: 1,
      lastCheckedAt: Date.parse("2026-12-06T11:59:00Z"),
    };
    expect(summarizeHealth(health, now)).toEqual(expected);
  });
});
