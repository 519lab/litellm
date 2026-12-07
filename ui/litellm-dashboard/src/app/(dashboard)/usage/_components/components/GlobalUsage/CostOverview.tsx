import { useMemo, useState } from "react";
import TopKeyView from "@/components/UsagePage/components/EntityUsage/TopKeyView";
import type { DailyData } from "@/components/UsagePage/types";
import SpendByProvider from "../EntityUsage/SpendByProvider";
import { UsagePanel } from "../UsagePanel";
import { DailySpendPanel } from "./DailySpendPanel";
import { providerRows, topKeyRows } from "./globalBreakdowns";
import { TopModelsCard } from "./TopModelsCard";

interface CostOverviewProps {
  results: DailyData[];
  days: DailyData[];
  loading: boolean;
  isReloading: boolean;
}

export function CostOverview({ results, days, loading, isReloading }: CostOverviewProps) {
  const [topKeysLimit, setTopKeysLimit] = useState(5);
  const topKeys = useMemo(() => topKeyRows(results, topKeysLimit), [results, topKeysLimit]);
  const providerSpend = useMemo(() => providerRows(results), [results]);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="xl:col-span-2">
        <DailySpendPanel days={days} loading={loading} isReloading={isReloading} />
      </div>
      <UsagePanel title="Top Virtual Keys">
        <TopKeyView topKeys={topKeys} teams={null} topKeysLimit={topKeysLimit} setTopKeysLimit={setTopKeysLimit} />
      </UsagePanel>
      <TopModelsCard results={results} loading={loading} isReloading={isReloading} />
      <div className="xl:col-span-2">
        <SpendByProvider loading={loading} isDateChanging={isReloading} providerSpend={providerSpend} />
      </div>
    </div>
  );
}
