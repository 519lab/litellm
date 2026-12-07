import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ACCESS_GROUP_FILTER } from "./modelQuery";
import { MODEL_PAGE_SIZE, useModelTableState } from "./useModelTableState";

const onPage = (pageIndex: number) => ({ pageIndex, pageSize: MODEL_PAGE_SIZE });

describe("useModelTableState", () => {
  it("restores current team models for a personal key by asking for direct access", () => {
    const { result } = renderHook(() => useModelTableState());
    expect(result.current.query.filters.directAccess).toBeUndefined();

    act(() => result.current.setView("current_team"));

    expect(result.current.query.filters.directAccess).toBe(true);
  });

  it("returns to the first page whenever the scope, view, provider, filters or sort change", () => {
    const { result } = renderHook(() => useModelTableState());
    const changes = [
      () => result.current.setScope({ kind: "team", teamId: "t-1" }),
      () => result.current.setView("current_team"),
      () => result.current.setProvider("openai"),
      () => result.current.setSearch("haiku"),
      () => result.current.onColumnFiltersChange([{ id: ACCESS_GROUP_FILTER, value: "fast" }]),
      () => result.current.onSortingChange([{ id: "model", desc: false }]),
    ];

    changes.forEach((change) => {
      act(() => result.current.setPagination(onPage(3)));
      act(change);
      expect(result.current.pagination).toEqual(onPage(0));
    });
    expect(result.current.query).toMatchObject({
      teamId: "t-1",
      sortBy: "model_name",
      filters: { provider: "openai", accessGroup: "fast" },
    });
  });

  it("resets every control to the default view", () => {
    const { result } = renderHook(() => useModelTableState());
    act(() => {
      result.current.setScope({ kind: "team", teamId: "t-1" });
      result.current.setView("current_team");
      result.current.setProvider("openai");
      result.current.setSearch("haiku");
      result.current.onSortingChange([{ id: "model", desc: true }]);
      result.current.setPagination(onPage(2));
    });

    act(() => result.current.reset());

    expect(result.current.scope).toEqual({ kind: "personal" });
    expect(result.current.view).toBe("all");
    expect(result.current.searchInput).toBe("");
    expect(result.current.pagination).toEqual(onPage(0));
    expect(result.current.query).toMatchObject({
      teamId: undefined,
      sortBy: undefined,
      filters: { provider: undefined, directAccess: undefined },
    });
  });
});
