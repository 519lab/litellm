import type { ChartTooltipComponent, ChartTooltipProps } from "@/components/shared/charts";
import type { DailyData } from "@/components/UsagePage/types";
import { formatNumberWithCommas } from "@/utils/dataUtils";
import { CHART_TOOLTIP } from "../UsagePanel";

const SHOWN = 5;

export const entityDailySpendTooltip = (
  entityLabel: string,
  nameOf: (entity: string, metadata: object) => string,
): ChartTooltipComponent =>
  function EntityDailySpendTooltip({ payload, active }: ChartTooltipProps) {
    const day: DailyData | undefined = active ? payload?.[0]?.payload : undefined;
    if (!day) return null;
    const entities = Object.entries(day.breakdown.entities ?? {}).sort(
      ([, a], [, b]) => b.metrics.spend - a.metrics.spend,
    );
    return (
      <div className={CHART_TOOLTIP}>
        <p className="mb-1 font-semibold">{day.date}</p>
        <p>Total Spend: ${formatNumberWithCommas(day.metrics.spend, 2)}</p>
        <p className="text-muted-foreground">Total Requests: {day.metrics.api_requests}</p>
        <p className="text-muted-foreground">Successful: {day.metrics.successful_requests}</p>
        <p className="text-muted-foreground">Failed: {day.metrics.failed_requests}</p>
        <p className="text-muted-foreground">Total Tokens: {day.metrics.total_tokens}</p>
        <p className="text-muted-foreground">
          Total {entityLabel}s: {entities.length}
        </p>
        <div className="mt-2 border-t border-border pt-2">
          <p className="font-semibold">Spend by {entityLabel}:</p>
          {entities.slice(0, SHOWN).map(([entity, data]) => (
            <p key={entity} className="text-muted-foreground">
              {nameOf(entity, data.metadata)}: ${formatNumberWithCommas(data.metrics.spend, 2)}
            </p>
          ))}
          {entities.length > SHOWN && (
            <p className="text-muted-foreground italic">...and {entities.length - SHOWN} more</p>
          )}
        </div>
      </div>
    );
  };
