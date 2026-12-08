import { Download, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { ActivityMetrics, processActivityData } from "@/components/activity_metrics";
import EntityUsageExportModal from "@/components/EntityUsageExport";
import type { Team } from "@/components/key_team_helpers/key_list";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { UsageSpendData } from "../../hooks/useUsageSpendData";
import { fillDailyGaps } from "../../usageAggregates";
import EndpointUsage from "../EndpointUsage/EndpointUsage";
import UsageAIChatPanel from "../UsageAIChatPanel";
import { UsageStatStrip, type UsageStatStripStatus } from "../UsageStatStrip/UsageStatStrip";
import { type PriorPeriod, readUsageTotals } from "../UsageStatStrip/usageTotals";
import type { DateRange } from "../UsageToolbar/UsageToolbar";
import { CostOverview } from "./CostOverview";

interface GlobalUsagePanelProps {
  accessToken: string | null;
  data: UsageSpendData;
  loading: boolean;
  isReloading: boolean;
  status: UsageStatStripStatus;
  previous: PriorPeriod;
  maxBudget: number | null;
  dateValue: DateRange;
  teams: Team[];
  onRetry: () => void;
}

const ACTIVITY_TABS = [
  { value: "models", label: "Model Activity", breakdown: "models" },
  { value: "keys", label: "Key Activity", breakdown: "api_keys" },
  { value: "mcp", label: "MCP Server Activity", breakdown: "mcp_servers" },
] as const;

export function GlobalUsagePanel(props: GlobalUsagePanelProps) {
  const { accessToken, data, loading, isReloading, teams } = props;
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  const { from, to } = props.dateValue;
  const totals = useMemo(() => readUsageTotals(data.metadata), [data.metadata]);
  const days = useMemo(
    () =>
      from && to
        ? fillDailyGaps(data.results, from, to)
        : [...data.results].sort((a, b) => a.date.localeCompare(b.date)),
    [data.results, from, to],
  );
  const activity = useMemo(
    () => ACTIVITY_TABS.map((tab) => ({ ...tab, metrics: processActivityData(data, tab.breakdown, teams) })),
    [data, teams],
  );

  return (
    <>
      <Tabs defaultValue="cost" className="mt-4 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="max-w-full justify-start overflow-x-auto">
            <TabsTrigger value="cost">Cost</TabsTrigger>
            {ACTIVITY_TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
            <TabsTrigger value="endpoints">Endpoint Activity</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsAiChatOpen(true)}>
              <Sparkles aria-hidden="true" />
              Ask AI
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIsExportOpen(true)}>
              <Download aria-hidden="true" />
              Export Data
            </Button>
          </div>
        </div>
        <UsageStatStrip
          status={props.status}
          totals={totals}
          previous={props.previous}
          days={days}
          maxBudget={props.maxBudget}
          dateRange={props.dateValue}
          onRetry={props.onRetry}
        />
        <TabsContent value="cost">
          <CostOverview results={data.results} days={days} loading={loading} isReloading={isReloading} />
        </TabsContent>
        {activity.map((tab) => (
          <TabsContent key={tab.value} value={tab.value}>
            <ActivityMetrics modelMetrics={tab.metrics} />
          </TabsContent>
        ))}
        <TabsContent value="endpoints">
          <EndpointUsage userSpendData={data} />
        </TabsContent>
      </Tabs>
      <EntityUsageExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        entityType="team"
        spendData={{
          results: data.results,
          metadata: {
            total_spend: totals.spend,
            total_api_requests: totals.requests,
            total_successful_requests: totals.successfulRequests,
            total_failed_requests: totals.failedRequests,
            total_tokens: totals.tokens,
          },
        }}
        dateRange={props.dateValue}
        selectedFilters={[]}
        customTitle="Export Usage Data"
      />
      <UsageAIChatPanel open={isAiChatOpen} onClose={() => setIsAiChatOpen(false)} accessToken={accessToken} />
    </>
  );
}
