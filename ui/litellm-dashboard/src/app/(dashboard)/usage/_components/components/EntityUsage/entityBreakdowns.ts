import type { DailyData, TagUsage } from "@/components/UsagePage/types";
import { bySpend, sumBreakdown, topBySpend, type UsageRow } from "../../usageAggregates";
import type { EntityList } from "./EntityUsage";

const stringField = (metadata: object, field: string): string | null => {
  const value: unknown = Object.entries(metadata).find(([key]) => key === field)?.[1];
  return typeof value === "string" && value.length > 0 ? value : null;
};

export const entityLabel = (entity: string, metadata: object, entityList: readonly EntityList[] | null): string =>
  entityList?.find((item) => item.value === entity)?.label ??
  stringField(metadata, "team_alias") ??
  stringField(metadata, "user_email") ??
  stringField(metadata, "user_alias") ??
  entity;

export type NamedRow = Omit<UsageRow<object>, "metadata"> & { name: string };

export const entityRows = (
  results: readonly DailyData[],
  entityList: readonly EntityList[] | null,
  selected: readonly string[],
): NamedRow[] =>
  bySpend(
    sumBreakdown(results, (day) => day.breakdown.entities)
      .filter((row) => selected.length === 0 || selected.includes(row.key))
      .map(({ metadata, ...row }) => ({ ...row, name: entityLabel(row.key, metadata, entityList) })),
  );

export const topModelRows = (results: readonly DailyData[], limit: number): NamedRow[] =>
  topBySpend(
    sumBreakdown(results, (day) => day.breakdown.models).map(({ metadata: _metadata, ...row }) => ({
      ...row,
      name: row.key,
    })),
    limit,
  );

export const topAgentRows = (results: readonly DailyData[], limit: number): NamedRow[] =>
  topBySpend(
    sumBreakdown(results, (day) => day.breakdown.entities).map(({ metadata, ...row }) => ({
      ...row,
      name: stringField(metadata, "agent_name") ?? row.key,
    })),
    limit,
  );

export const providerRows = (results: readonly DailyData[]): NamedRow[] =>
  bySpend(
    sumBreakdown(results, (day) => day.breakdown.providers)
      .filter((row) => row.spend > 0)
      .map(({ metadata: _metadata, ...row }) => ({ ...row, name: row.key })),
  );

export interface EntityKeyRow {
  api_key: string;
  key_alias: string;
  tags: TagUsage[];
  spend: number;
}

const tagUsageByKey = (results: readonly DailyData[]): ReadonlyMap<string, TagUsage[]> => {
  const usages = results.flatMap((day) =>
    Object.entries(day.breakdown.entities ?? {}).flatMap(([tag, data]) =>
      Object.entries(data.api_key_breakdown ?? {}).map(([key, usage]) => ({ key, tag, usage: usage.metrics.spend })),
    ),
  );
  const totals = usages.reduce((acc, { key, tag, usage }) => {
    const tags = acc.get(key) ?? new Map<string, number>();
    return acc.set(key, tags.set(tag, (tags.get(tag) ?? 0) + usage));
  }, new Map<string, Map<string, number>>());
  return new Map([...totals].map(([key, tags]) => [key, [...tags].map(([tag, usage]) => ({ tag, usage }))]));
};

export const topKeyRows = (results: readonly DailyData[], limit: number): EntityKeyRow[] => {
  const tags = tagUsageByKey(results);
  return topBySpend(
    sumBreakdown(results, (day) => day.breakdown.api_keys).map(({ key, metadata, spend }) => ({
      api_key: key,
      key_alias: metadata.key_alias || "-",
      tags: tags.get(key) ?? [],
      spend,
    })),
    limit,
  );
};
