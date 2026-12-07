import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Sparkline } from "@/components/ui/sparkline";
import { cn } from "@/lib/cva.config";
import type { Change } from "./usageTotals";

export type ChangeTone = "up-is-good" | "up-is-bad" | "neutral";

interface KpiCellProps {
  label: string;
  value: ReactNode;
  change: Change;
  tone: ChangeTone;
  series: readonly number[];
  comparison: string;
}

const TONE_CLASS: Record<"good" | "bad" | "neutral", string> = {
  good: "text-ok",
  bad: "text-err",
  neutral: "text-muted-foreground",
};

const toneFor = (tone: ChangeTone, rising: boolean): keyof typeof TONE_CLASS => {
  if (tone === "neutral") return "neutral";
  return rising === (tone === "up-is-good") ? "good" : "bad";
};

const CHANGE_CAPTION: Partial<Record<Change["kind"], string>> = {
  none: "no prior data",
  pending: "comparing with prior period",
};

function ChangeBadge({ change, tone }: { change: Change; tone: ChangeTone }) {
  if (change.kind === "none" || change.kind === "pending") return null;
  const rising = change.value >= 0;
  const Arrow = rising ? ArrowUpRight : ArrowDownRight;
  const unit = change.kind === "points" ? " pt" : "%";
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-mono text-xs", TONE_CLASS[toneFor(tone, rising)])}>
      <Arrow className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{rising ? "up" : "down"}</span>
      {Math.abs(change.value).toFixed(1)}
      {unit}
    </span>
  );
}

export function KpiCell({ label, value, change, tone, series, comparison }: KpiCellProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 p-4">
      <dt className="eyebrow text-muted-foreground">{label}</dt>
      <dd className="flex flex-wrap items-baseline gap-2">
        <span className="font-display text-[26px] leading-none font-semibold tracking-tight tabular-nums">{value}</span>
        <ChangeBadge change={change} tone={tone} />
      </dd>
      <dd className="flex items-end justify-between gap-3">
        <span className="font-mono text-[11px] text-muted-foreground">{CHANGE_CAPTION[change.kind] ?? comparison}</span>
        <Sparkline values={series} label={`${label} per day`} className="h-7 w-28" />
      </dd>
    </div>
  );
}
