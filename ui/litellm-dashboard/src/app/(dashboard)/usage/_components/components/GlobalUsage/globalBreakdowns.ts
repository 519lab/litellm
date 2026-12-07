import type { DailyData, KeyMetadata } from "@/components/UsagePage/types";
import { sumBreakdown, topBySpend } from "../../usageAggregates";

export type ModelView = "groups" | "individual";

export type ModelSpendRow = {
  key: string;
  spend: number;
  requests: number;
  successful_requests: number;
  failed_requests: number;
  tokens: number;
};

export type ProviderSpendRow = Omit<ModelSpendRow, "key"> & { provider: string };

export interface KeySpendRow {
  api_key: string;
  key_alias: string;
  tags: NonNullable<KeyMetadata["tags"]>;
  spend: number;
}

const withoutMetadata = <M>({ metadata: _metadata, ...row }: ModelSpendRow & { metadata: M }): ModelSpendRow => row;

export const topModelRows = (results: readonly DailyData[], view: ModelView, limit: number): ModelSpendRow[] =>
  topBySpend(
    sumBreakdown(results, (day) => (view === "groups" ? day.breakdown.model_groups : day.breakdown.models)).map(
      withoutMetadata,
    ),
    limit,
  );

export const providerRows = (results: readonly DailyData[]): ProviderSpendRow[] =>
  sumBreakdown(results, (day) => day.breakdown.providers).map(({ key, metadata: _metadata, ...row }) => ({
    provider: key,
    ...row,
  }));

export const topKeyRows = (results: readonly DailyData[], limit: number): KeySpendRow[] =>
  topBySpend(
    sumBreakdown(results, (day) => day.breakdown.api_keys).map(({ key, metadata, spend }) => ({
      api_key: key,
      key_alias: metadata.key_alias || "-",
      tags: metadata.tags ?? [],
      spend,
    })),
    limit,
  );
