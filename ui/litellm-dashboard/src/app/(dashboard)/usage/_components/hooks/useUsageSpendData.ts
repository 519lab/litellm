import { useEffect, useMemo, useState } from "react";
import { userDailyActivityAggregatedCall, userDailyActivityCall } from "@/components/networking";
import type { DailyData } from "@/components/UsagePage/types";
import { usePaginatedDailyActivity } from "./usePaginatedDailyActivity";

export interface UsageSpendData {
  results: DailyData[];
  metadata: Record<string, unknown>;
}

interface UsageSpendQuery {
  accessToken: string | null;
  startTime: Date | null;
  endTime: Date | null;
  userId: string | null;
}

type AggregatedResult = { key: string; kind: "ok"; data: UsageSpendData } | { key: string; kind: "failed" };

const EMPTY: UsageSpendData = { results: [], metadata: {} };

export function useUsageSpendData({ accessToken, startTime, endTime, userId }: UsageSpendQuery) {
  const [reloadToken, setReloadToken] = useState(0);
  const [result, setResult] = useState<AggregatedResult | null>(null);
  const ready = Boolean(accessToken && startTime && endTime);
  const requestKey = JSON.stringify([startTime?.getTime(), endTime?.getTime(), userId, reloadToken]);

  useEffect(() => {
    if (!accessToken || !startTime || !endTime) return;
    let cancelled = false;
    userDailyActivityAggregatedCall(accessToken, startTime, endTime, userId)
      .then((data: UsageSpendData) => {
        if (!cancelled) setResult({ key: requestKey, kind: "ok", data });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, kind: "failed" });
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, startTime, endTime, userId, requestKey]);

  const current = result?.key === requestKey ? result : null;
  const aggregatedFailed = current?.kind === "failed";

  const paginated = usePaginatedDailyActivity({
    fetchFn: userDailyActivityCall,
    args: [accessToken, startTime, endTime, userId],
    enabled: aggregatedFailed && ready,
  });

  const data = useMemo<UsageSpendData>(() => {
    if (current?.kind === "ok") return current.data;
    if (aggregatedFailed) return paginated.data;
    return EMPTY;
  }, [current, aggregatedFailed, paginated.data]);

  const fallbackPending = aggregatedFailed && ready && paginated.progress.currentPage === 0;
  const loading = (ready && current === null) || paginated.loading || fallbackPending;

  return {
    data,
    loading,
    isReloading: loading && result !== null,
    isComparable: !aggregatedFailed,
    error: aggregatedFailed ? paginated.error : null,
    paginated,
    reload: () => setReloadToken((token) => token + 1),
  };
}
