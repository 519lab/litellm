"use client";

import { useState, type ReactNode } from "react";
import { Meter, MeterIndicator, MeterTrack, meterTone } from "@/components/ui/meter";
import { cn } from "@/lib/cva.config";
import { Sparkline } from "./Sparkline";
import {
  type HealthSummary,
  errorTone,
  formatAgo,
  formatPercent,
  formatRate,
  formatUsd,
  summarizeHealth,
} from "./telemetry";
import { useLatestHealth, useLiveActivity, useMonthSpend, useProxyBudget } from "./useTelemetry";

interface TelemetryRailProps {
  enabled: boolean;
}

const Cell = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <section aria-label={label} className={cn("flex min-w-0 flex-col justify-center gap-1 px-4 py-2", className)}>
    <p className="font-mono text-[10.5px] font-medium tracking-[0.14em] text-muted-foreground uppercase">{label}</p>
    {children}
  </section>
);

const Led = ({ tone }: { tone: "ok" | "warn" | "err" | "idle" }) => (
  <span
    aria-hidden
    className={cn(
      "inline-block size-2 flex-none rounded-full",
      tone === "ok" && "bg-ok shadow-[0_0_8px_var(--ok)]",
      tone === "warn" && "bg-warn shadow-[0_0_8px_var(--warn)]",
      tone === "err" && "bg-err shadow-[0_0_8px_var(--err)]",
      tone === "idle" && "bg-muted-foreground/50",
    )}
  />
);

const ERROR_TEXT = { ok: "text-ok", warn: "text-warn", err: "text-err" } as const;

const Figure = ({ children }: { children: ReactNode }) => (
  <span className="font-display text-lg leading-none font-semibold tabular-nums text-foreground">{children}</span>
);

const Note = ({ children }: { children: ReactNode }) => (
  <span className="truncate font-mono text-[11px] text-muted-foreground">{children}</span>
);

function LiveCell({ enabled }: TelemetryRailProps) {
  const { data, isError } = useLiveActivity(enabled);
  if (isError)
    return (
      <Cell label="Live traffic">
        <Note>Live traffic is unavailable</Note>
      </Cell>
    );
  if (!data)
    return (
      <Cell label="Live traffic">
        <Note>Loading…</Note>
      </Cell>
    );
  if (!data.available)
    return (
      <Cell label="Live traffic">
        <Note>Spend logs are disabled</Note>
      </Cell>
    );
  return (
    <Cell label="Live traffic">
      <div className="flex items-center gap-3">
        <Led tone={data.requests > 0 ? "ok" : "idle"} />
        <Figure>
          {formatRate(data.requests_per_second)}
          <span className="ml-1 font-mono text-[11px] font-normal text-muted-foreground">req/s</span>
        </Figure>
        <Sparkline values={data.buckets.map((b) => b.requests)} label="Requests per bucket over the window" />
        <span className={cn("font-mono text-xs tabular-nums", ERROR_TEXT[errorTone(data.error_rate)])}>
          {formatPercent(data.error_rate)} err
        </span>
      </div>
      <Note>
        last {data.window_seconds}s · ~{data.lag_seconds}s delay
      </Note>
    </Cell>
  );
}

function SpendCell({ enabled }: TelemetryRailProps) {
  const [now] = useState(() => new Date());
  const spend = useMonthSpend(enabled, now);
  const budget = useProxyBudget(enabled);
  if (spend.isError)
    return (
      <Cell label="Spend this month">
        <Note>Spend is unavailable</Note>
      </Cell>
    );
  if (spend.data === undefined)
    return (
      <Cell label="Spend this month">
        <Note>Loading…</Note>
      </Cell>
    );
  const maxBudget = budget.data ?? null;
  return (
    <Cell label="Spend this month">
      <div className="flex items-baseline gap-2">
        <Figure>{formatUsd(spend.data)}</Figure>
        {maxBudget !== null && <Note>of {formatUsd(maxBudget)} budget</Note>}
      </div>
      {maxBudget !== null && maxBudget > 0 && (
        <Meter value={spend.data} max={maxBudget} aria-label="Spend against the proxy budget" className="max-w-56">
          <MeterTrack>
            <MeterIndicator tone={meterTone(spend.data, maxBudget)} />
          </MeterTrack>
        </Meter>
      )}
    </Cell>
  );
}

const healthNote = (summary: HealthSummary, now: number): string => {
  if (summary.failing.length > 0) return summary.failing.join(", ");
  if (summary.lastCheckedAt === null) return "never checked";
  return `checked ${formatAgo(summary.lastCheckedAt, now)}`;
};

function HealthCell({ enabled }: TelemetryRailProps) {
  const { data, isError, dataUpdatedAt } = useLatestHealth(enabled);
  if (isError || data === null)
    return (
      <Cell label="Model health">
        <Note>Health checks are unavailable</Note>
      </Cell>
    );
  if (data === undefined)
    return (
      <Cell label="Model health">
        <Note>Loading…</Note>
      </Cell>
    );
  const summary = summarizeHealth(data, dataUpdatedAt);
  if (summary.total === 0)
    return (
      <Cell label="Model health">
        <Note>No health checks recorded yet</Note>
      </Cell>
    );
  return (
    <Cell label="Model health">
      <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
        <span className="flex items-center gap-1.5 text-foreground">
          <Led tone="ok" /> {summary.healthy} healthy
        </span>
        {summary.failing.length > 0 && (
          <span className="flex items-center gap-1.5 text-err" title={summary.failing.join(", ")}>
            <Led tone="err" /> {summary.failing.length} failing
          </span>
        )}
        {summary.stale > 0 && (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Led tone="idle" /> {summary.stale} stale
          </span>
        )}
      </div>
      <Note>{healthNote(summary, dataUpdatedAt)}</Note>
    </Cell>
  );
}

export function TelemetryRail({ enabled }: TelemetryRailProps) {
  if (!enabled) return null;
  return (
    <div
      role="region"
      aria-label="Gateway telemetry"
      className="glass grid flex-none grid-cols-1 divide-y divide-border border-b border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0"
    >
      <LiveCell enabled={enabled} />
      <SpendCell enabled={enabled} />
      <HealthCell enabled={enabled} />
    </div>
  );
}

export default TelemetryRail;
