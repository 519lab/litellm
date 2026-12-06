import { formatNumberWithCommas } from "@/utils/dataUtils";
import type { UsageTotals } from "../UsageStatStrip/usageTotals";
import { UsagePanel } from "../UsagePanel";

interface EntitySummaryProps {
  entityLabel: string;
  totals: UsageTotals;
}

export function EntitySummary({ entityLabel, totals }: EntitySummaryProps) {
  const figures = [
    { label: "Total Spend", value: `$${formatNumberWithCommas(totals.spend, 2)}`, tone: "" },
    { label: "Total Requests", value: totals.requests.toLocaleString(), tone: "" },
    { label: "Successful Requests", value: totals.successfulRequests.toLocaleString(), tone: "text-ok" },
    { label: "Failed Requests", value: totals.failedRequests.toLocaleString(), tone: "text-err" },
    { label: "Total Tokens", value: totals.tokens.toLocaleString(), tone: "" },
  ];

  return (
    <UsagePanel title={`${entityLabel} Spend Overview`} contentClassName="p-0">
      <dl className="grid grid-cols-2 divide-border sm:grid-cols-3 xl:grid-cols-5 xl:divide-x">
        {figures.map((figure) => (
          <div key={figure.label} className="flex flex-col gap-1.5 p-4">
            <dt className="eyebrow text-muted-foreground">{figure.label}</dt>
            <dd
              className={`font-display text-2xl leading-none font-semibold tracking-tight tabular-nums ${figure.tone}`}
            >
              {figure.value}
            </dd>
          </div>
        ))}
      </dl>
    </UsagePanel>
  );
}
