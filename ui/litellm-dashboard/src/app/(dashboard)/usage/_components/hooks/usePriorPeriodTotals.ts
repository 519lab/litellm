import { useEffect, useState } from "react";
import { userDailyActivityAggregatedCall } from "@/components/networking";
import { readUsageTotals, type UsageTotals } from "../components/UsageStatStrip/usageTotals";
import { priorWindow } from "../usageAggregates";

interface PriorPeriodQuery {
  accessToken: string | null;
  startTime: Date | null;
  endTime: Date | null;
  userId: string | null;
  enabled: boolean;
}

type PriorResult = { key: string; totals: UsageTotals | null };

export function usePriorPeriodTotals({ accessToken, startTime, endTime, userId, enabled }: PriorPeriodQuery) {
  const [result, setResult] = useState<PriorResult | null>(null);
  const requestKey = JSON.stringify([startTime?.getTime(), endTime?.getTime(), userId]);

  useEffect(() => {
    if (!enabled) return;
    if (!accessToken || !startTime || !endTime) return;
    let cancelled = false;
    const prior = priorWindow(startTime, endTime);
    userDailyActivityAggregatedCall(accessToken, prior.from, prior.to, userId)
      .then((data: { metadata?: Record<string, unknown> }) => {
        if (!cancelled) setResult({ key: requestKey, totals: readUsageTotals(data.metadata ?? {}) });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, totals: null });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, accessToken, startTime, endTime, userId, requestKey]);

  return enabled && result?.key === requestKey ? result.totals : null;
}
