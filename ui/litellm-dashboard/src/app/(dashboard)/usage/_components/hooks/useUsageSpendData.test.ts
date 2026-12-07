import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as networking from "@/components/networking";
import { useUsageSpendData } from "./useUsageSpendData";

vi.mock("@/components/networking", () => ({
  userDailyActivityAggregatedCall: vi.fn(),
  userDailyActivityCall: vi.fn(),
}));

const aggregated = vi.mocked(networking.userDailyActivityAggregatedCall);
const paginatedCall = vi.mocked(networking.userDailyActivityCall);
const QUERY = { accessToken: "sk", startTime: new Date(2026, 11, 1), endTime: new Date(2026, 11, 7), userId: null };
const response = (spend: number) => ({ results: [], metadata: { total_spend: spend } });

describe("useUsageSpendData", () => {
  beforeEach(() => {
    aggregated.mockReset();
    paginatedCall.mockReset();
  });

  it("is loading until the aggregated response arrives, then exposes it as comparable", async () => {
    aggregated.mockResolvedValue(response(3));

    const { result } = renderHook(() => useUsageSpendData(QUERY));

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data.metadata.total_spend).toBe(3);
    expect(result.current.isComparable).toBe(true);
    expect(paginatedCall).not.toHaveBeenCalled();
  });

  it("falls back to the paginated endpoint and stops being comparable when aggregation fails", async () => {
    aggregated.mockRejectedValue(new Error("no aggregate"));
    paginatedCall.mockResolvedValue({ ...response(5), metadata: { total_spend: 5, total_pages: 1 } });

    const { result } = renderHook(() => useUsageSpendData(QUERY));

    await waitFor(() => expect(paginatedCall).toHaveBeenCalled());
    await waitFor(() => expect(result.current.data.metadata.total_spend).toBe(5));
    expect(result.current.isComparable).toBe(false);
  });

  it("stays loading between the failed aggregate and the first paginated page", async () => {
    aggregated.mockRejectedValue(new Error("no aggregate"));
    paginatedCall.mockResolvedValue({ ...response(5), metadata: { total_spend: 5, total_pages: 1 } });
    const settledEmpty = vi.fn();

    const { result } = renderHook(() => {
      const spend = useUsageSpendData(QUERY);
      if (!spend.loading && spend.data.metadata.total_spend !== 5) settledEmpty();
      return spend;
    });

    await waitFor(() => expect(result.current.data.metadata.total_spend).toBe(5));
    expect(result.current.loading).toBe(false);
    expect(settledEmpty).not.toHaveBeenCalled();
  });

  it("ignores a response for a range that is no longer selected", async () => {
    const resolvers: ((value: ReturnType<typeof response>) => void)[] = [];
    aggregated.mockImplementation(() => new Promise((resolve) => resolvers.push(resolve)));
    const { result, rerender } = renderHook((query) => useUsageSpendData(query), { initialProps: QUERY });

    rerender({ ...QUERY, startTime: new Date(2026, 10, 1) });
    await act(async () => resolvers[0](response(1)));

    expect(result.current.loading).toBe(true);
    await act(async () => resolvers[1](response(2)));
    expect(result.current.data.metadata.total_spend).toBe(2);
  });

  it("keeps the current response when a stale one arrives after it", async () => {
    const resolvers: ((value: ReturnType<typeof response>) => void)[] = [];
    aggregated.mockImplementation(() => new Promise((resolve) => resolvers.push(resolve)));
    const { result, rerender } = renderHook((query) => useUsageSpendData(query), { initialProps: QUERY });

    rerender({ ...QUERY, startTime: new Date(2026, 10, 1) });
    await act(async () => resolvers[1](response(2)));
    await act(async () => resolvers[0](response(1)));

    expect(result.current.loading).toBe(false);
    expect(result.current.data.metadata.total_spend).toBe(2);
  });

  it("refetches on reload and reports it as a reload", async () => {
    aggregated.mockResolvedValueOnce(response(1)).mockReturnValueOnce(new Promise(() => {}));
    const { result } = renderHook(() => useUsageSpendData(QUERY));
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => result.current.reload());

    expect(aggregated).toHaveBeenCalledTimes(2);
    expect(result.current.isReloading).toBe(true);
  });
});
