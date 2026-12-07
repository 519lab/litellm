import { useId, useState } from "react";
import { DonutChart } from "@/components/shared/charts";
import { ChartLoader } from "@/components/shared/chart_loader";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { formatNumberWithCommas } from "@/utils/dataUtils";
import { UsageBreakdownTable } from "../UsageBreakdownTable";
import { UsagePanel } from "../UsagePanel";
import { PROVIDER_COLORS, renderProviderName } from "./EntityProviderUsage";

export interface ProviderSpendData {
  provider: string;
  spend: number;
  requests: number;
  successful_requests: number;
  failed_requests: number;
  tokens: number;
}

interface ProviderFilter {
  includeZeroSpend: boolean;
  includeUnknown: boolean;
}

interface SpendByProviderProps {
  loading: boolean;
  isDateChanging: boolean;
  providerSpend: readonly ProviderSpendData[];
}

export const visibleProviders = (
  rows: readonly ProviderSpendData[],
  { includeZeroSpend, includeUnknown }: ProviderFilter,
): ProviderSpendData[] =>
  rows.filter((row) =>
    row.provider?.toLowerCase() === "unknown" ? includeUnknown : includeZeroSpend || row.spend > 0,
  );

function FilterSwitch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <span className="flex items-center gap-2">
      <Switch id={id} size="sm" checked={checked} onCheckedChange={onChange} />
      <Label htmlFor={id} className="font-mono text-[11px] font-normal text-muted-foreground">
        {label}
      </Label>
    </span>
  );
}

export default function SpendByProvider({ loading, isDateChanging, providerSpend }: SpendByProviderProps) {
  const [includeZeroSpend, setIncludeZeroSpend] = useState(false);
  const [includeUnknown, setIncludeUnknown] = useState(false);
  const rows = visibleProviders(providerSpend, { includeZeroSpend, includeUnknown }).map((row, index) => ({
    ...row,
    key: `${row.provider ?? ""}-${index}`,
    name: row.provider ?? "",
  }));

  return (
    <UsagePanel
      className="h-full"
      title="Spend by Provider"
      description="Unknown covers requests that failed before reaching a provider"
      aside={
        <span className="flex flex-wrap items-center gap-4">
          <FilterSwitch label="Show Zero Spend" checked={includeZeroSpend} onChange={setIncludeZeroSpend} />
          <FilterSwitch label="Show Unknown" checked={includeUnknown} onChange={setIncludeUnknown} />
        </span>
      }
    >
      {loading ? (
        <ChartLoader isDateChanging={isDateChanging} />
      ) : (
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
          <div className="min-w-0 overflow-x-auto">
            <UsageBreakdownTable label="Provider" rows={rows} spendDecimals={2} renderName={renderProviderName} />
          </div>
        </div>
      )}
    </UsagePanel>
  );
}
