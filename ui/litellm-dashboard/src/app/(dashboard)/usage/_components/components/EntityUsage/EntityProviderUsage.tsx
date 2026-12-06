import { ProviderLogo } from "@/components/molecules/models/ProviderLogo";
import { DonutChart } from "@/components/shared/charts";
import { formatNumberWithCommas } from "@/utils/dataUtils";
import { UsageBreakdownTable } from "../UsageBreakdownTable";
import { UsagePanel } from "../UsagePanel";
import type { NamedRow } from "./entityBreakdowns";

const PROVIDER_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

export function EntityProviderUsage({ rows }: { rows: readonly NamedRow[] }) {
  return (
    <UsagePanel title="Provider Usage">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DonutChart
          className="h-40"
          data={rows}
          index="name"
          category="spend"
          valueFormatter={(value) => `$${formatNumberWithCommas(value, 2)}`}
          colors={PROVIDER_COLORS}
          showLabel
          startAngle={90}
          endAngle={-270}
        />
        <UsageBreakdownTable
          label="Provider"
          rows={rows}
          spendDecimals={2}
          renderName={(row) => (
            <span className="flex items-center gap-2">
              <ProviderLogo provider={row.name} />
              {row.name}
            </span>
          )}
        />
      </div>
    </UsagePanel>
  );
}
