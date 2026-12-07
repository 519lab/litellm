"use client";

import { ProviderLogo } from "@/components/molecules/models/ProviderLogo";
import { CellTooltip } from "@/components/shared/table_cells/cell_tooltip";
import { Badge } from "@/components/ui/badge";
import { formatAgo } from "@/lib/formatAgo";
import { cn } from "@/lib/cva.config";
import type { ModelHealth } from "./modelHealth";
import { formatCompact, formatLimits, formatPricePer1M, type ModelRow } from "./modelRow";

const MONO = "font-mono text-xs tabular-nums";
const VISIBLE_ACCESS_GROUPS = 2;

const healthLabel = (health: ModelHealth, now: number): string => {
  if (health.kind === "unchecked") return "Not health checked yet";
  const status = health.kind === "healthy" ? "Healthy" : "Unhealthy";
  const when = health.checkedAt === null ? "check time unknown" : `checked ${formatAgo(health.checkedAt, now)}`;
  return `${status} · ${when}${health.stale ? " (stale)" : ""}`;
};

const healthTone = (health: ModelHealth): string => {
  if (health.kind === "unchecked") return "text-muted-foreground/50 shadow-none";
  if (health.kind === "unhealthy") return "text-err";
  return health.stale ? "text-warn" : "text-ok";
};

export function HealthLed({ health, now }: { readonly health: ModelHealth; readonly now: number }) {
  const label = healthLabel(health, now);
  return (
    <CellTooltip
      content={label}
      trigger={
        <span className="flex size-4 flex-none items-center justify-center" data-health={health.kind}>
          <span className={cn("led", healthTone(health))} aria-hidden="true" />
          <span className="sr-only">{label}</span>
        </span>
      }
    />
  );
}

interface ModelNameCellProps {
  readonly row: ModelRow;
  readonly health: ModelHealth | null;
  readonly now: number;
}

export function ModelNameCell({ row, health, now }: ModelNameCellProps) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {health ? <HealthLed health={health} now={now} /> : null}
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-mono text-[13px] font-medium" title={row.displayName}>
            {row.displayName}
          </span>
          {row.blocked ? <Badge variant="outline">paused</Badge> : null}
        </div>
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-muted-foreground">
          <span aria-hidden="true" className="contents">
            <ProviderLogo provider={row.provider} className="size-3.5" />
          </span>
          <span className={cn(MONO, "truncate")} title={row.litellmModel ?? undefined}>
            {row.provider} · {row.litellmModel ?? "-"}
          </span>
        </div>
      </div>
    </div>
  );
}

export function PriceCell({ value }: { readonly value: number | null }) {
  return <span className={cn(MONO, "block text-right")}>{formatPricePer1M(value)}</span>;
}

export function ContextCell({ value }: { readonly value: number | null }) {
  return <span className={cn(MONO, "block text-right")}>{value == null ? "-" : formatCompact(value)}</span>;
}

export function LimitsCell({ row }: { readonly row: ModelRow }) {
  return <span className={cn(MONO, "text-muted-foreground")}>{formatLimits(row)}</span>;
}

export function AccessGroupsCell({ groups }: { readonly groups: readonly string[] }) {
  if (groups.length === 0) return <span className="text-muted-foreground">-</span>;
  const hidden = groups.length - VISIBLE_ACCESS_GROUPS;
  return (
    <div className="flex min-w-0 items-center gap-1">
      {groups.slice(0, VISIBLE_ACCESS_GROUPS).map((group) => (
        <Badge key={group} variant="secondary" className="max-w-[12ch] truncate font-mono">
          {group}
        </Badge>
      ))}
      {hidden > 0 ? (
        <CellTooltip
          content={groups.join(", ")}
          trigger={<span className={cn(MONO, "text-muted-foreground")}>+{hidden}</span>}
        />
      ) : null}
    </div>
  );
}

export function SourceCell({ row }: { readonly row: ModelRow }) {
  return (
    <div className="min-w-0">
      <div className="text-xs font-medium">{row.isDbModel ? "Database" : "Config file"}</div>
      <div className={cn(MONO, "mt-0.5 truncate text-muted-foreground")} title={row.credentialName ?? undefined}>
        {row.credentialName ? `credential ${row.credentialName}` : "manual credentials"}
      </div>
    </div>
  );
}

export function CreatedCell({ row }: { readonly row: ModelRow }) {
  if (!row.isDbModel) return <span className="text-xs text-muted-foreground">Defined in config</span>;
  const date = row.createdAt ? new Date(row.createdAt) : null;
  return (
    <div className="min-w-0">
      <div className="truncate text-xs font-medium">{row.createdBy || "Unknown"}</div>
      <div className={cn(MONO, "mt-0.5 text-muted-foreground")}>
        {date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : "Unknown date"}
      </div>
    </div>
  );
}
