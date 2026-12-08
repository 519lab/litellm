"use client";

import { Meter, MeterSegments, type MeterSegmentTone } from "@/components/ui/meter";
import { formatUsdAmount } from "@/lib/formatUsdAmount";

export type BudgetLimitRule = "blocks-at-limit" | "blocks-over-limit";

interface SpendBudgetCellProps {
  spend: number | null | undefined;
  maxBudget: number | null | undefined;
  teamMaxBudget?: number | null;
  limitRule?: BudgetLimitRule;
}

type BudgetState = { tone: MeterSegmentTone; note: string | null };

const NEAR_BUDGET = 0.95;
const WARN_BUDGET = 0.8;
const formatSpend = (spend: number): string => (spend > 0 ? formatUsdAmount(spend, 4) : "$0.00");

export const budgetState = (spend: number, budget: number, rule: BudgetLimitRule): BudgetState => {
  const exhausted = rule === "blocks-at-limit" ? spend >= budget : spend > budget;
  if (exhausted) return { tone: "over", note: "Budget exhausted" };
  const ratio = spend / budget;
  if (ratio >= NEAR_BUDGET) return { tone: "over", note: "Near budget" };
  if (ratio >= WARN_BUDGET) return { tone: "warning", note: null };
  return { tone: "default", note: null };
};

export function SpendBudgetCell({
  spend,
  maxBudget,
  teamMaxBudget,
  limitRule = "blocks-at-limit",
}: SpendBudgetCellProps) {
  const spendValue = typeof spend === "number" && !Number.isNaN(spend) ? spend : 0;
  const budget = maxBudget ?? teamMaxBudget ?? null;
  const isTeamBudget = maxBudget == null && teamMaxBudget != null;
  const hasBudget = typeof budget === "number" && budget > 0;

  const spendText = formatSpend(spendValue);
  const budgetLabel = budget === null ? "· Unlimited" : `/ ${formatUsdAmount(budget)}${isTeamBudget ? " (Team)" : ""}`;
  const state = hasBudget ? budgetState(spendValue, budget, isTeamBudget ? "blocks-over-limit" : limitRule) : null;

  return (
    <div className="flex min-w-[130px] flex-col gap-1.5">
      <div className="whitespace-nowrap font-mono text-xs tabular-nums">
        <span className="font-medium text-foreground">{spendText}</span>{" "}
        <span className="text-muted-foreground">{budgetLabel}</span>
      </div>
      {hasBudget && state && (
        <Meter value={spendValue} max={budget} aria-valuetext={`${spendText} of ${formatUsdAmount(budget)}`}>
          <MeterSegments value={spendValue} max={budget} tone={state.tone} />
        </Meter>
      )}
      {state?.note && <span className="text-[11px] text-err">{state.note}</span>}
    </div>
  );
}
