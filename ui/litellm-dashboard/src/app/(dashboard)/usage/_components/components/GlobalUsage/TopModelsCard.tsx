import { useState } from "react";
import { ChartLoader } from "@/components/shared/chart_loader";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DailyData } from "@/components/UsagePage/types";
import { formatNumberWithCommas } from "@/utils/dataUtils";
import { UsagePanel } from "../UsagePanel";
import { type ModelView, topModelRows } from "./globalBreakdowns";

interface TopModelsCardProps {
  results: readonly DailyData[];
  loading: boolean;
  isReloading: boolean;
}

const LIMITS = [5, 10, 25, 50] as const;
const VIEW_LABELS: Record<ModelView, { title: string; toggle: string }> = {
  groups: { title: "Top Public Model Names", toggle: "Public Model Name" },
  individual: { title: "Top Litellm Models", toggle: "Litellm Model Name" },
};
const HEADERS = ["Model", "Spend", "", "Requests", "Failed", "Tokens"] as const;
const NUMERIC = "px-4 text-right font-mono tabular-nums";

const isModelView = (value: unknown): value is ModelView => value === "groups" || value === "individual";

export function TopModelsCard({ results, loading, isReloading }: TopModelsCardProps) {
  const [view, setView] = useState<ModelView>("groups");
  const [limit, setLimit] = useState<number>(5);
  const rows = topModelRows(results, view, limit);
  const maxSpend = Math.max(0, ...rows.map((row) => row.spend));

  return (
    <UsagePanel
      title={VIEW_LABELS[view].title}
      className="h-full"
      contentClassName="p-0"
      aside={
        <Tabs value={view} onValueChange={(value) => isModelView(value) && setView(value)}>
          <TabsList>
            {(["groups", "individual"] as const).map((option) => (
              <TabsTrigger key={option} value={option}>
                {VIEW_LABELS[option].toggle}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      }
      footer={
        <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-2">
          <span className="eyebrow text-muted-foreground">Show</span>
          <Tabs value={String(limit)} onValueChange={(value) => setLimit(Number(value))}>
            <TabsList>
              {LIMITS.map((value) => (
                <TabsTrigger key={value} value={String(value)}>
                  {value}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      }
    >
      {loading ? (
        <ChartLoader isDateChanging={isReloading} />
      ) : (
        <div className="max-h-[600px] overflow-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="text-left">
                {HEADERS.map((header, index) => (
                  <th
                    key={header || "bar"}
                    scope="col"
                    className={`eyebrow h-9 border-b border-border px-4 font-normal text-muted-foreground ${
                      index === 0 || index === 2 ? "" : "text-right"
                    }`}
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-border last:border-b-0 hover:bg-muted/50">
                  <td className="h-10 max-w-64 truncate px-4 font-mono font-medium" title={row.key}>
                    {row.key}
                  </td>
                  <td className={NUMERIC}>${formatNumberWithCommas(row.spend, 2)}</td>
                  <td className="w-[24%] px-4">
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="bg-grad h-full rounded-full"
                        style={{ width: `${maxSpend > 0 ? (row.spend / maxSpend) * 100 : 0}%` }}
                      />
                    </div>
                  </td>
                  <td className={NUMERIC}>{row.requests.toLocaleString()}</td>
                  <td className={`${NUMERIC} ${row.failed_requests > 0 ? "text-err" : "text-muted-foreground"}`}>
                    {row.failed_requests.toLocaleString()}
                  </td>
                  <td className={NUMERIC}>{row.tokens.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="px-4 py-6 text-sm text-muted-foreground">No model usage in this range</p>}
        </div>
      )}
    </UsagePanel>
  );
}
