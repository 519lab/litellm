import { ChevronDown, ChevronRight, CircleAlert, Info, RefreshCw } from "lucide-react";
import React, { useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { DailyData } from "@/components/UsagePage/types";
import { formatNumberWithCommas } from "@/utils/dataUtils";
import { KpiCell } from "./KpiCell";
import { averageCost, dailySeries, errorRate, periodChanges, type PriorPeriod, type UsageTotals } from "./usageTotals";

export type UsageStatStripStatus = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready" };

export const usageStatStripStatus = (loading: boolean, error: string | null): UsageStatStripStatus => {
  if (loading) return { kind: "loading" };
  if (error !== null) return { kind: "error", message: error };
  return { kind: "ready" };
};

export interface UsageStatStripProps {
  status: UsageStatStripStatus;
  totals: UsageTotals;
  previous: PriorPeriod;
  days: readonly DailyData[];
  maxBudget: number | null;
  dateRange: { from?: Date; to?: Date };
  onRetry: () => void;
}

export const FAILED_REQUESTS_HELP =
  "Includes requests that failed to route to a provider, tool usage failures, and other request errors where the " +
  "provider cannot be determined.";

const formatRange = ({ from, to }: { from?: Date; to?: Date }): string | null => {
  if (!from || !to) return null;
  const sameYear = from.getFullYear() === to.getFullYear();
  const fromText = from.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });
  const toText = to.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return `${fromText} – ${toText}`;
};

const formatCurrency = (value: number): string => `$${formatNumberWithCommas(value, 4)}`;

const PANEL = "glass border-grad rounded-xl";
const HERO_COLUMNS = { withSpend: "xl:grid-cols-4", withoutSpend: "xl:grid-cols-2" } as const;
const STAT_CELL = "flex min-w-36 flex-1 flex-col gap-0.5 px-4 py-2.5";
const STAT_LABEL = "flex items-center gap-1 eyebrow text-muted-foreground";
const STAT_VALUE = "flex items-center gap-1.5 font-mono text-sm font-medium tabular-nums text-foreground";

interface StatProps {
  label: React.ReactNode;
  value: React.ReactNode;
}

const Stat: React.FC<StatProps> = ({ label, value }) => (
  <div className={STAT_CELL}>
    <dt className={STAT_LABEL}>{label}</dt>
    <dd className={STAT_VALUE}>{value}</dd>
  </div>
);

const LoadingStrip: React.FC = () => (
  <div className={`${PANEL} grid grid-cols-2 xl:grid-cols-4`} role="status" aria-label="Loading usage summary">
    {Array.from({ length: 4 }, (_, index) => (
      <div key={index} className="flex flex-col gap-2 p-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-3 w-full" />
      </div>
    ))}
  </div>
);

const ErrorStrip: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <div className={`${PANEL} flex items-center justify-between gap-3 px-4 py-3`} role="alert">
    <span className="flex items-center gap-2 text-sm text-err">
      <CircleAlert className="size-4" aria-hidden="true" />
      Failed to load usage summary: {message}
    </span>
    <Button variant="outline" size="sm" onClick={onRetry}>
      <RefreshCw aria-hidden="true" />
      Retry
    </Button>
  </div>
);

const EmptyStrip: React.FC<{ range: string | null }> = ({ range }) => (
  <div className={`${PANEL} flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground`}>
    <span>No usage in this range</span>
    {range && <span className="font-mono tabular-nums">{range}</span>}
  </div>
);

const FailedLabel: React.FC = () => (
  <>
    Failed Requests
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label="About failed requests"
            className="rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        }
      >
        <Info className="size-3.5" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent>{FAILED_REQUESTS_HELP}</TooltipContent>
    </Tooltip>
  </>
);

const TokenBreakdown: React.FC<{ totals: UsageTotals }> = ({ totals }) => (
  <div id="usage-token-breakdown" className="flex w-full flex-wrap divide-x divide-border border-t border-border">
    <Stat label="Input Tokens" value={totals.promptTokens.toLocaleString()} />
    <Stat label="Output Tokens" value={totals.completionTokens.toLocaleString()} />
    <Stat label="Cache Read Tokens" value={totals.cacheReadTokens.toLocaleString()} />
    <Stat label="Cache Write Tokens" value={totals.cacheWriteTokens.toLocaleString()} />
  </div>
);

export const UsageStatStrip: React.FC<UsageStatStripProps> = (props) => {
  const { status, totals, previous, days, maxBudget, dateRange, onRetry } = props;
  const [showTokenBreakdown, setShowTokenBreakdown] = useState(false);
  const range = formatRange(dateRange);

  if (status.kind === "loading") return <LoadingStrip />;
  if (status.kind === "error") return <ErrorStrip message={status.message} onRetry={onRetry} />;
  if (totals.requests === 0 && totals.tokens === 0) return <EmptyStrip range={range} />;

  const hasSpend = totals.spend > 0;
  const changes = periodChanges(totals, previous);
  const series = dailySeries(days);
  const comparison = `vs prior ${days.length} days`;

  return (
    <TooltipProvider>
      <dl aria-label="Usage summary" className={`${PANEL} glow overflow-hidden`}>
        <div
          className={`grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 xl:divide-x ${
            HERO_COLUMNS[hasSpend ? "withSpend" : "withoutSpend"]
          }`}
        >
          {hasSpend && (
            <KpiCell
              label="Total Spend"
              value={formatCurrency(totals.spend)}
              change={changes.spend}
              tone="neutral"
              series={series.spend}
              comparison={comparison}
            />
          )}
          <KpiCell
            label="Total Requests"
            value={totals.requests.toLocaleString()}
            change={changes.requests}
            tone="up-is-good"
            series={series.requests}
            comparison={comparison}
          />
          <KpiCell
            label="Error Rate"
            value={`${errorRate(totals.requests, totals.failedRequests).toFixed(2)}%`}
            change={changes.errorRate}
            tone="up-is-bad"
            series={series.errorRate}
            comparison={comparison}
          />
          {hasSpend && (
            <KpiCell
              label="Avg Cost / Request"
              value={formatCurrency(averageCost(totals.spend, totals.requests))}
              change={changes.averageCost}
              tone="neutral"
              series={series.averageCost}
              comparison={comparison}
            />
          )}
        </div>
        <div className="flex flex-wrap divide-x divide-border border-t border-border">
          {range && <Stat label="Period" value={range} />}
          {hasSpend && (
            <Stat label="Max Budget" value={maxBudget === null ? "No limit" : `${formatCurrency(maxBudget)} limit`} />
          )}
          <Stat label="Successful Requests" value={totals.successfulRequests.toLocaleString()} />
          <Stat
            label={<FailedLabel />}
            value={
              <>
                {totals.failedRequests > 0 && (
                  <CircleAlert className="size-4 text-muted-foreground" aria-label="Has failures" role="img" />
                )}
                {totals.failedRequests.toLocaleString()}
              </>
            }
          />
          <div className={STAT_CELL}>
            <dt className={STAT_LABEL}>Total Tokens</dt>
            <dd className={STAT_VALUE}>
              <button
                type="button"
                aria-expanded={showTokenBreakdown}
                aria-controls="usage-token-breakdown"
                onClick={() => setShowTokenBreakdown((open) => !open)}
                className="flex items-center gap-1 rounded-sm outline-none hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                {totals.tokens.toLocaleString()}
                {showTokenBreakdown ? (
                  <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
                ) : (
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                )}
              </button>
            </dd>
          </div>
          {showTokenBreakdown && <TokenBreakdown totals={totals} />}
        </div>
      </dl>
    </TooltipProvider>
  );
};
