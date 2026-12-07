import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as networking from "@/components/networking";
import { isoDay } from "../usageAggregates";
import { usePriorPeriodTotals } from "./usePriorPeriodTotals";

vi.mock("@/components/networking", () => ({ userDailyActivityAggregatedCall: vi.fn() }));

const aggregated = vi.mocked(networking.userDailyActivityAggregatedCall);
const START = new Date(2026, 11, 1, 9);
const END = new Date(2026, 11, 7, 17);
const QUERY = { accessToken: "sk-admin", startTime: START, endTime: END, userId: "u-1" };

describe("usePriorPeriodTotals", () => {
  beforeEach(() => {
    aggregated.mockReset();
  });

  it("fetches the same number of days ending the day before the range and returns their totals", async () => {
    aggregated.mockResolvedValue({ results: [], metadata: { total_spend: 12.5, total_api_requests: 40 } });

    const { result } = renderHook(() => usePriorPeriodTotals({ ...QUERY, enabled: true }));

    expect(result.current).toEqual({ kind: "loading" });
    await waitFor(() => expect(result.current.kind).toBe("ready"));
    expect(result.current).toMatchObject({ kind: "ready", totals: { spend: 12.5, requests: 40 } });
    const [token, from, to, userId] = aggregated.mock.calls[0];
    expect([token, isoDay(from), isoDay(to), userId]).toEqual(["sk-admin", "2026-11-24", "2026-11-30", "u-1"]);
  });

  it("makes no request and reports no comparison while disabled", () => {
    const { result } = renderHook(() => usePriorPeriodTotals({ ...QUERY, enabled: false }));

    expect(result.current).toEqual({ kind: "unavailable" });
    expect(aggregated).not.toHaveBeenCalled();
  });

  it("settles on unavailable when the prior period cannot be loaded", async () => {
    aggregated.mockRejectedValue(new Error("boom"));

    const { result } = renderHook(() => usePriorPeriodTotals({ ...QUERY, enabled: true }));

    expect(result.current).toEqual({ kind: "loading" });
    await waitFor(() => expect(result.current).toEqual({ kind: "unavailable" }));
  });

  it("goes back to loading once the range changes instead of keeping the old totals", async () => {
    aggregated.mockResolvedValueOnce({ results: [], metadata: { total_api_requests: 1 } });
    aggregated.mockReturnValueOnce(new Promise(() => {}));
    const { result, rerender } = renderHook((props) => usePriorPeriodTotals(props), {
      initialProps: { ...QUERY, enabled: true },
    });
    await waitFor(() => expect(result.current.kind).toBe("ready"));

    rerender({ ...QUERY, startTime: new Date(2026, 10, 1), enabled: true });

    expect(result.current).toEqual({ kind: "loading" });
  });
});
