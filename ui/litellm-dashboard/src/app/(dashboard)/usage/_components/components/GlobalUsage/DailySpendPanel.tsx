import { BarChart, type ChartTooltipComponent, type ChartTooltipProps } from "@/components/shared/charts";
import { ChartLoader } from "@/components/shared/chart_loader";
import type { DailyData } from "@/components/UsagePage/types";
import { valueFormatterSpend } from "@/components/UsagePage/utils/value_formatters";
import { formatNumberWithCommas } from "@/utils/dataUtils";
import { summarizeDailySpend } from "../../usageAggregates";
import { CHART_TOOLTIP, UsagePanel } from "../UsagePanel";

interface DailySpendPanelProps {
  days: DailyData[];
  loading: boolean;
  isReloading: boolean;
  tooltip?: ChartTooltipComponent;
}

const usd = (value: number): string => `$${formatNumberWithCommas(value, 2)}`;

function DailySpendTooltip({ payload, active }: ChartTooltipProps) {
  const day: DailyData | undefined = active ? payload?.[0]?.payload : undefined;
  if (!day) return null;
  return (
    <div className={CHART_TOOLTIP}>
      <p className="mb-1 font-semibold">{day.date}</p>
      <p>Spend: {usd(day.metrics.spend)}</p>
      <p className="text-muted-foreground">Requests: {day.metrics.api_requests}</p>
      <p className="text-muted-foreground">Successful: {day.metrics.successful_requests}</p>
      <p className="text-muted-foreground">Failed: {day.metrics.failed_requests}</p>
      <p className="text-muted-foreground">Tokens: {day.metrics.total_tokens}</p>
    </div>
  );
}

export function DailySpendPanel({ days, loading, isReloading, tooltip = DailySpendTooltip }: DailySpendPanelProps) {
  const summary = summarizeDailySpend(days);
  const figures = [
    { label: "Period total", value: usd(summary.total) },
    { label: "Daily average", value: usd(summary.average) },
    { label: "Peak day", value: summary.peak ? `${usd(summary.peak.spend)} · ${summary.peak.date.slice(5)}` : "None" },
  ];

  return (
    <UsagePanel
      title="Daily Spend"
      aside="local dates · empty days at $0"
      footer={
        <dl className="grid grid-cols-3 divide-x divide-border border-t border-border">
          {figures.map((figure) => (
            <div key={figure.label} className="px-4 py-3">
              <dt className="eyebrow text-muted-foreground">{figure.label}</dt>
              <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{loading ? "…" : figure.value}</dd>
            </div>
          ))}
        </dl>
      }
    >
      {loading ? (
        <ChartLoader isDateChanging={isReloading} />
      ) : (
        <BarChart
          data={days}
          index="date"
          categories={["metrics.spend"]}
          colors={["var(--chart-1)"]}
          valueFormatter={valueFormatterSpend}
          yAxisWidth={80}
          showLegend={false}
          customTooltip={tooltip}
        />
      )}
    </UsagePanel>
  );
}
