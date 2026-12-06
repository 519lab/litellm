import { BarChart, type ChartTooltipProps } from "@/components/shared/charts";
import { valueFormatterSpend } from "@/components/UsagePage/utils/value_formatters";
import { formatNumberWithCommas } from "@/utils/dataUtils";
import { UsageBreakdownTable } from "../UsageBreakdownTable";
import { CHART_TOOLTIP, UsagePanel } from "../UsagePanel";
import type { NamedRow } from "./entityBreakdowns";

interface EntitySpendBreakdownProps {
  entityLabel: string;
  rows: readonly NamedRow[];
}

const CHART_ROWS = 5;
const LABEL_LENGTH = 15;

const shortName = (name: string): string => (name.length > LABEL_LENGTH ? `${name.slice(0, LABEL_LENGTH)}...` : name);

function EntityTooltip({ payload, active }: ChartTooltipProps) {
  const row: (NamedRow & { label: string }) | undefined = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div className={CHART_TOOLTIP}>
      <p className="mb-1 font-semibold">{row.name}</p>
      <p>Spend: ${formatNumberWithCommas(row.spend, 4)}</p>
      <p className="text-muted-foreground">Requests: {row.requests.toLocaleString()}</p>
      <p className="text-ok">Successful: {row.successful_requests.toLocaleString()}</p>
      <p className="text-err">Failed: {row.failed_requests.toLocaleString()}</p>
      <p className="text-muted-foreground">Tokens: {row.tokens.toLocaleString()}</p>
    </div>
  );
}

export function EntitySpendBreakdown({ entityLabel, rows }: EntitySpendBreakdownProps) {
  const spent = rows.filter((row) => row.spend > 0);
  const chartRows = spent.slice(0, CHART_ROWS).map((row) => ({ ...row, label: shortName(row.name) }));

  return (
    <UsagePanel
      title={`Spend Per ${entityLabel}`}
      description={
        <>
          Showing Top {CHART_ROWS} by Spend. Get Started by Tracking cost per {entityLabel}{" "}
          <a
            href="https://docs.litellm.ai/docs/proxy/enterprise#spend-tracking"
            className="text-primary underline-offset-2 hover:underline"
          >
            here
          </a>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BarChart
          className="h-52"
          data={chartRows}
          index="label"
          categories={["spend"]}
          colors={["var(--chart-1)"]}
          valueFormatter={valueFormatterSpend}
          layout="vertical"
          showLegend={false}
          yAxisWidth={150}
          customTooltip={EntityTooltip}
        />
        <div className="h-52 overflow-y-auto">
          <UsageBreakdownTable label={entityLabel} rows={spent} spendDecimals={4} />
        </div>
      </div>
    </UsagePanel>
  );
}
