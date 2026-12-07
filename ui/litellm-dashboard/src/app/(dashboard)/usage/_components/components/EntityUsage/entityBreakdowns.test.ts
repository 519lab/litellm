import { describe, expect, it } from "vitest";
import type { DailyData, SpendMetrics } from "@/components/UsagePage/types";
import { entityLabel, entityRows, providerRows, topAgentRows, topKeyRows } from "./entityBreakdowns";

const m = (spend: number): SpendMetrics => ({
  spend,
  prompt_tokens: 0,
  completion_tokens: 0,
  total_tokens: 0,
  api_requests: 1,
  successful_requests: 1,
  failed_requests: 0,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
});

const keyUsage = (spend: number) => ({ metrics: m(spend), metadata: { key_alias: null, team_id: null } });

const entity = (spend: number, metadata: object, keys: Record<string, number> = {}) => ({
  metrics: m(spend),
  metadata,
  api_key_breakdown: Object.fromEntries(Object.entries(keys).map(([key, s]) => [key, keyUsage(s)])),
});

const day = (date: string, breakdown: Partial<DailyData["breakdown"]>): DailyData => ({
  date,
  metrics: m(0),
  breakdown: { models: {}, model_groups: {}, mcp_servers: {}, providers: {}, api_keys: {}, entities: {}, ...breakdown },
});

describe("entityLabel", () => {
  it("prefers the entity list, then team alias, user email, user alias and finally the raw id", () => {
    const list = [{ label: "Listed", value: "e1" }];
    expect(entityLabel("e1", { team_alias: "Team" }, list)).toBe("Listed");
    expect(entityLabel("e2", { team_alias: "Team", user_email: "a@b.c" }, list)).toBe("Team");
    expect(entityLabel("e2", { user_email: "a@b.c", user_alias: "alias" }, null)).toBe("a@b.c");
    expect(entityLabel("e2", { user_alias: "alias" }, null)).toBe("alias");
    expect(entityLabel("e2", { team_alias: "" }, null)).toBe("e2");
  });
});

describe("entityRows", () => {
  const results = [
    day("2026-12-01", { entities: { a: entity(1, { team_alias: "A" }), b: entity(5, {}) } }),
    day("2026-12-02", { entities: { a: entity(2, {}) } }),
  ];

  it("sums entities across days, ranks by spend and labels them", () => {
    expect(entityRows(results, null, []).map((r) => [r.key, r.name, r.spend])).toEqual([
      ["b", "b", 5],
      ["a", "A", 3],
    ]);
  });

  it("keeps only the selected entities when a filter is set", () => {
    expect(entityRows(results, null, ["a"]).map((r) => r.key)).toEqual(["a"]);
  });
});

describe("topAgentRows", () => {
  it("names agents by their agent_name metadata and falls back to the id", () => {
    const results = [day("2026-12-01", { entities: { x: entity(2, { agent_name: "Planner" }), y: entity(1, {}) } })];
    expect(topAgentRows(results, 5).map((r) => r.name)).toEqual(["Planner", "y"]);
  });
});

describe("providerRows", () => {
  it("drops providers with no spend and ranks the rest", () => {
    const results = [
      day("2026-12-01", { providers: { openai: entity(0, {}), anthropic: entity(2, {}), azure: entity(3, {}) } }),
    ];
    expect(providerRows(results).map((r) => r.name)).toEqual(["azure", "anthropic"]);
  });
});

describe("topKeyRows", () => {
  it("sums each key's spend per tag across the whole range", () => {
    const results = [
      day("2026-12-01", {
        api_keys: { k1: keyUsage(3) },
        entities: { prod: entity(3, {}, { k1: 2 }), beta: entity(1, {}, { k1: 1 }) },
      }),
      day("2026-12-02", { api_keys: { k1: keyUsage(4) }, entities: { prod: entity(4, {}, { k1: 4 }) } }),
    ];
    expect(topKeyRows(results, 5)).toEqual([
      {
        api_key: "k1",
        key_alias: "-",
        tags: [
          { tag: "prod", usage: 6 },
          { tag: "beta", usage: 1 },
        ],
        spend: 7,
      },
    ]);
  });
});
