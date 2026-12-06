import { describe, expect, it } from "vitest";
import type { DailyData, SpendMetrics } from "@/components/UsagePage/types";
import { providerRows, topKeyRows, topModelRows } from "./globalBreakdowns";

const m = (spend: number, api_requests = 1): SpendMetrics => ({
  spend,
  prompt_tokens: 0,
  completion_tokens: 0,
  total_tokens: api_requests * 10,
  api_requests,
  successful_requests: api_requests,
  failed_requests: 0,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
});

const metric = (spend: number, requests = 1) => ({ metrics: m(spend, requests), metadata: {}, api_key_breakdown: {} });
const keyMetric = (spend: number, key_alias: string | null) => ({
  metrics: m(spend),
  metadata: { key_alias, team_id: null, tags: [{ tag: "prod", usage: spend }] },
});

const day = (date: string, breakdown: Partial<DailyData["breakdown"]>): DailyData => ({
  date,
  metrics: m(0),
  breakdown: { models: {}, model_groups: {}, mcp_servers: {}, providers: {}, api_keys: {}, entities: {}, ...breakdown },
});

const FIRST_DAY = {
  models: { "azure/gpt": metric(1), "openai/gpt": metric(4) },
  model_groups: { gpt: metric(5, 2) },
  providers: { openai: metric(4), azure: metric(1) },
  api_keys: { hashA: keyMetric(2, "team-a"), hashB: keyMetric(3, null) },
};
const SECOND_DAY = {
  models: { "azure/gpt": metric(6) },
  model_groups: { gpt: metric(6) },
  providers: { azure: metric(6) },
  api_keys: { hashA: keyMetric(2, "team-a") },
};
const results = [day("2026-12-01", FIRST_DAY), day("2026-12-02", SECOND_DAY)];

describe("topModelRows", () => {
  it("reads model groups for the public view and deployments for the litellm view", () => {
    expect(topModelRows(results, "groups", 5)).toEqual([
      { key: "gpt", spend: 11, requests: 3, successful_requests: 3, failed_requests: 0, tokens: 30 },
    ]);
    expect(topModelRows(results, "individual", 5).map((r) => [r.key, r.spend])).toEqual([
      ["azure/gpt", 7],
      ["openai/gpt", 4],
    ]);
  });

  it("applies the limit after ranking", () => {
    expect(topModelRows(results, "individual", 1).map((r) => r.key)).toEqual(["azure/gpt"]);
  });
});

describe("providerRows", () => {
  it("names each row by provider and sums across days", () => {
    expect(providerRows(results).map((r) => [r.provider, r.spend, r.requests])).toEqual([
      ["openai", 4, 1],
      ["azure", 7, 2],
    ]);
  });
});

describe("topKeyRows", () => {
  it("ranks keys by spend, falls back to a dash for a missing alias and keeps tags", () => {
    expect(topKeyRows(results, 5)).toEqual([
      { api_key: "hashA", key_alias: "team-a", tags: [{ tag: "prod", usage: 2 }], spend: 4 },
      { api_key: "hashB", key_alias: "-", tags: [{ tag: "prod", usage: 3 }], spend: 3 },
    ]);
  });
});
