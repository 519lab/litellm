import { describe, expect, it } from "vitest";
import { ACCESS_GROUP_FILTER, MODEL_GROUP_FILTER, toModelTableQuery } from "./modelQuery";

const base = {
  scope: { kind: "personal" } as const,
  view: "all" as const,
  search: "",
  provider: null,
  columnFilters: [],
  sorting: [],
};

describe("toModelTableQuery", () => {
  it("sends no scope filters for the default personal, all models view", () => {
    expect(toModelTableQuery(base)).toEqual({
      teamId: undefined,
      search: undefined,
      sortBy: undefined,
      sortOrder: undefined,
      filters: { provider: undefined, accessGroup: undefined, model: undefined, directAccess: undefined },
    });
  });

  it("asks for directly accessible models only for personal current team models", () => {
    expect(toModelTableQuery({ ...base, view: "current_team" }).filters.directAccess).toBe(true);
    const team = toModelTableQuery({ ...base, view: "current_team", scope: { kind: "team", teamId: "t-1" } });
    expect(team.filters.directAccess).toBeUndefined();
    expect(team.teamId).toBe("t-1");
  });

  it("scopes to the selected team in either view", () => {
    expect(toModelTableQuery({ ...base, scope: { kind: "team", teamId: "t-1" } }).teamId).toBe("t-1");
  });

  it("passes the provider chip, drawer filters and trimmed search to the server", () => {
    const query = toModelTableQuery({
      ...base,
      search: "  haiku ",
      provider: "anthropic",
      columnFilters: [
        { id: ACCESS_GROUP_FILTER, value: "fast" },
        { id: MODEL_GROUP_FILTER, value: " claude-haiku " },
      ],
    });
    expect(query.search).toBe("haiku");
    expect(query.filters).toMatchObject({ provider: "anthropic", accessGroup: "fast", model: "claude-haiku" });
  });

  it("maps sortable columns to the server's sort fields and drops the rest", () => {
    expect(toModelTableQuery({ ...base, sorting: [{ id: "input_cost", desc: true }] })).toMatchObject({
      sortBy: "costs",
      sortOrder: "desc",
    });
    expect(toModelTableQuery({ ...base, sorting: [{ id: "model", desc: false }] })).toMatchObject({
      sortBy: "model_name",
      sortOrder: "asc",
    });
    expect(toModelTableQuery({ ...base, sorting: [{ id: "context", desc: false }] })).toMatchObject({
      sortBy: undefined,
      sortOrder: undefined,
    });
  });
});
