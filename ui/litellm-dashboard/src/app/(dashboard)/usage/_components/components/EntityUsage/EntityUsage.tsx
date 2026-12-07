import { useMemo, useState } from "react";
import useTeams from "@/app/(dashboard)/hooks/useTeams";
import { ActivityMetrics, processActivityData } from "@/components/activity_metrics";
import TeamMultiSelect from "@/components/common_components/team_multi_select";
import { UsageExportHeader } from "@/components/EntityUsageExport";
import type { EntityType } from "@/components/EntityUsageExport/types";
import {
  agentDailyActivityCall,
  customerDailyActivityCall,
  organizationDailyActivityCall,
  tagDailyActivityCall,
  teamDailyActivityCall,
  userDailyActivityCall,
} from "@/components/networking";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePaginatedDailyActivity } from "../../hooks/usePaginatedDailyActivity";
import { fillDailyGaps } from "../../usageAggregates";
import EndpointUsage from "../EndpointUsage/EndpointUsage";
import { PaginationProgressBanner } from "../PaginationProgressBanner";
import { readUsageTotals } from "../UsageStatStrip/usageTotals";
import type { DateRange } from "../UsageToolbar/UsageToolbar";
import { EntityCostTab } from "./EntityCostTab";

export interface EntityList {
  label: string;
  value: string;
}

interface EntityUsageProps {
  accessToken: string | null;
  entityType: EntityType;
  entityList: EntityList[] | null;
  dateValue: DateRange;
}

type FetchFn = Parameters<typeof usePaginatedDailyActivity>[0]["fetchFn"];

const ENTITY_FETCH_FNS: Record<EntityType, FetchFn> = {
  tag: tagDailyActivityCall,
  team: teamDailyActivityCall,
  organization: organizationDailyActivityCall,
  customer: customerDailyActivityCall,
  agent: agentDailyActivityCall,
  user: userDailyActivityCall,
};

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const filterArgFor = (entityType: EntityType, selected: string[]): string | string[] | null => {
  if (selected.length === 0) return null;
  return entityType === "user" ? selected[0] : selected;
};

const EntityUsage = ({ accessToken, entityType, entityList, dateValue }: EntityUsageProps) => {
  const { teams } = useTeams();
  const [selected, setSelected] = useState<string[]>([]);
  const startTime = useMemo(() => (dateValue.from ? new Date(dateValue.from) : null), [dateValue.from]);
  const endTime = useMemo(() => (dateValue.to ? new Date(dateValue.to) : null), [dateValue.to]);
  const enabled = Boolean(accessToken && startTime && endTime);
  const isTeam = entityType === "team";

  const spend = usePaginatedDailyActivity({
    fetchFn: ENTITY_FETCH_FNS[entityType],
    args: [accessToken, startTime, endTime, filterArgFor(entityType, selected)],
    enabled,
  });
  const agents = usePaginatedDailyActivity({
    fetchFn: agentDailyActivityCall,
    args: [accessToken, startTime, endTime, null],
    enabled: enabled && isTeam,
  });

  const results = spend.data.results;
  const totals = useMemo(() => readUsageTotals(spend.data.metadata), [spend.data.metadata]);
  const days = useMemo(
    () => (startTime && endTime ? fillDailyGaps(results, startTime, endTime) : results),
    [results, startTime, endTime],
  );
  const metrics = useMemo(
    () => ({
      models: processActivityData(spend.data, "models", teams || []),
      keys: processActivityData(spend.data, "api_keys", teams || []),
      agents: isTeam ? processActivityData(agents.data, "entities", teams || []) : {},
    }),
    [spend.data, agents.data, teams, isTeam],
  );
  const label = capitalize(entityType);
  const hideCaching = entityType === "agent";

  return (
    <div className="relative w-full">
      <PaginationProgressBanner
        isFetchingMore={spend.isFetchingMore}
        cancelled={spend.cancelled}
        progress={spend.progress}
        onCancel={spend.cancel}
      />
      {isTeam && (
        <PaginationProgressBanner
          kind="agent"
          isFetchingMore={agents.isFetchingMore}
          cancelled={agents.cancelled}
          progress={agents.progress}
          onCancel={agents.cancel}
        />
      )}
      {isTeam && (
        <div className="mb-4">
          <p className="mb-2 text-sm text-muted-foreground">Filter by team</p>
          <TeamMultiSelect value={selected} onChange={setSelected} />
        </div>
      )}
      <UsageExportHeader
        dateValue={dateValue}
        entityType={entityType}
        spendData={{
          results,
          metadata: {
            total_spend: totals.spend,
            total_api_requests: totals.requests,
            total_successful_requests: totals.successfulRequests,
            total_failed_requests: totals.failedRequests,
            total_tokens: totals.tokens,
          },
        }}
        showFilters={!isTeam && entityList !== null && entityList.length > 0}
        filterLabel={`Filter by ${entityType}`}
        filterPlaceholder={`Select ${entityType} to filter...`}
        selectedFilters={selected}
        onFiltersChange={setSelected}
        filterOptions={entityList ?? undefined}
        filterMode={entityType === "user" ? "single" : "multiple"}
        teams={teams || []}
      />
      <Tabs defaultValue="cost" className="mt-1 gap-4">
        <TabsList>
          <TabsTrigger value="cost">Cost</TabsTrigger>
          <TabsTrigger value="models">{hideCaching ? "Request / Token Consumption" : "Model Activity"}</TabsTrigger>
          {isTeam && <TabsTrigger value="agents">Agent Activity</TabsTrigger>}
          <TabsTrigger value="keys">Key Activity</TabsTrigger>
          <TabsTrigger value="endpoints">Endpoint Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="cost">
          <EntityCostTab
            entityType={entityType}
            label={label}
            results={results}
            days={days}
            agentResults={agents.data.results}
            totals={totals}
            entityList={entityList}
            selected={selected}
          />
        </TabsContent>
        <TabsContent value="models">
          <ActivityMetrics modelMetrics={metrics.models} hidePromptCachingMetrics={hideCaching} />
        </TabsContent>
        {isTeam && (
          <TabsContent value="agents">
            <ActivityMetrics modelMetrics={metrics.agents} />
          </TabsContent>
        )}
        <TabsContent value="keys">
          <ActivityMetrics modelMetrics={metrics.keys} hidePromptCachingMetrics={hideCaching} />
        </TabsContent>
        <TabsContent value="endpoints">
          <EndpointUsage userSpendData={spend.data} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default EntityUsage;
