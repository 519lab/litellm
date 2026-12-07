import { useMemo, useState } from "react";
import TopKeyView from "@/components/UsagePage/components/EntityUsage/TopKeyView";
import type { DailyData } from "@/components/UsagePage/types";
import { DailySpendPanel } from "../GlobalUsage/DailySpendPanel";
import type { UsageTotals } from "../UsageStatStrip/usageTotals";
import { UsagePanel } from "../UsagePanel";
import { EntityProviderUsage } from "./EntityProviderUsage";
import { EntitySpendBreakdown } from "./EntitySpendBreakdown";
import { EntitySummary } from "./EntitySummary";
import { entityDailySpendTooltip } from "./EntityDailySpendTooltip";
import type { EntityList } from "./EntityUsage";
import {
  entityLabel,
  entityRows,
  type NamedRow,
  providerRows,
  topAgentRows,
  topKeyRows,
  topModelRows,
} from "./entityBreakdowns";
import TopModelView from "./TopModelView";

export interface EntityCostTabProps {
  entityType: string;
  label: string;
  results: DailyData[];
  days: DailyData[];
  agentResults: DailyData[];
  totals: UsageTotals;
  entityList: EntityList[] | null;
  selected: string[];
}

const asTopModels = (rows: readonly NamedRow[]) => rows.map((row) => ({ ...row, key: row.name }));

export function EntityCostTab(props: EntityCostTabProps) {
  const { entityType, label, results, entityList } = props;
  const [keysLimit, setKeysLimit] = useState(5);
  const [modelsLimit, setModelsLimit] = useState(5);
  const [agentsLimit, setAgentsLimit] = useState(5);
  const tooltip = useMemo(
    () => entityDailySpendTooltip(label, (entity, metadata) => entityLabel(entity, metadata, entityList)),
    [label, entityList],
  );

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="xl:col-span-2">
        <EntitySummary entityLabel={label} totals={props.totals} />
      </div>
      <div className="xl:col-span-2">
        <DailySpendPanel days={props.days} loading={false} isReloading={false} tooltip={tooltip} />
      </div>
      <div className="xl:col-span-2">
        <EntitySpendBreakdown entityLabel={label} rows={entityRows(results, entityList, props.selected)} />
      </div>
      <UsagePanel title="Top Virtual Keys">
        <TopKeyView
          topKeys={topKeyRows(results, keysLimit)}
          teams={null}
          showTags={entityType === "tag"}
          topKeysLimit={keysLimit}
          setTopKeysLimit={setKeysLimit}
        />
      </UsagePanel>
      <UsagePanel title={entityType === "agent" ? "Top Agents" : "Top Models"}>
        <TopModelView
          topModels={asTopModels(topModelRows(results, modelsLimit))}
          topModelsLimit={modelsLimit}
          setTopModelsLimit={setModelsLimit}
        />
      </UsagePanel>
      {entityType === "team" && (
        <UsagePanel title="Top Agents Driving Spend" className="xl:col-span-2">
          <TopModelView
            topModels={asTopModels(topAgentRows(props.agentResults, agentsLimit))}
            topModelsLimit={agentsLimit}
            setTopModelsLimit={setAgentsLimit}
          />
        </UsagePanel>
      )}
      <div className="xl:col-span-2">
        <EntityProviderUsage rows={providerRows(results)} />
      </div>
    </div>
  );
}
