import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { newRowIds, useFreshRowIds } from "./useFreshRowIds";

describe("newRowIds", () => {
  it("marks nothing without a baseline, including an empty one", () => {
    expect([...newRowIds(null, ["a", "b"])]).toEqual([]);
    expect([...newRowIds(new Set(), ["a", "b"])]).toEqual([]);
  });

  it("returns the ids missing from the baseline", () => {
    expect([...newRowIds(new Set(["b", "c"]), ["a", "b", "c"])]).toEqual(["a"]);
  });
});

type Query = Parameters<typeof useFreshRowIds>[0];

const settledPage = (ids: string[], version: number, overrides: Partial<Query> = {}): Query => ({
  ids,
  scope: "page-1",
  version,
  settled: true,
  live: true,
  ...overrides,
});

const renderFresh = (initial: Query) => renderHook((query: Query) => useFreshRowIds(query), { initialProps: initial });

describe("useFreshRowIds", () => {
  it("highlights nothing on the first load", () => {
    const { result } = renderFresh(settledPage(["a", "b"], 1));
    expect([...result.current]).toEqual([]);
  });

  it("highlights only the rows a refresh of the same view added", () => {
    const { result, rerender } = renderFresh(settledPage(["b", "c"], 1));

    rerender(settledPage(["a", "b", "c"], 2));

    expect([...result.current]).toEqual(["a"]);
  });

  it("highlights nothing when a new view arrives after the old rows were shown under its scope", () => {
    const { result, rerender } = renderFresh(settledPage(["b", "c"], 1));

    rerender(settledPage(["b", "c"], 1, { scope: "page-2", settled: false }));
    rerender(settledPage(["x", "y"], 2, { scope: "page-2" }));

    expect([...result.current]).toEqual([]);
  });

  it("highlights nothing while a deferred search catches up, then nothing once it has", () => {
    const { result, rerender } = renderFresh(settledPage(["a"], 1, { scope: "search-abc" }));

    rerender(settledPage(["a"], 1, { scope: "search-ab", settled: false }));
    expect([...result.current]).toEqual([]);
    rerender(settledPage(["a", "b", "c"], 1, { scope: "search-ab" }));

    expect([...result.current]).toEqual([]);
  });

  it("drops the last highlight when a refetch brings the same rows back", () => {
    const { result, rerender } = renderFresh(settledPage(["b"], 1));
    rerender(settledPage(["a", "b"], 2));
    expect([...result.current]).toEqual(["a"]);

    rerender(settledPage(["a", "b"], 2, { settled: false }));
    rerender(settledPage(["a", "b"], 3));

    expect([...result.current]).toEqual([]);
  });

  it("does not replay an old highlight when live tail is switched back on", () => {
    const { result, rerender } = renderFresh(settledPage(["b"], 1));
    rerender(settledPage(["a", "b"], 2));

    rerender(settledPage(["a", "b"], 2, { live: false }));
    expect([...result.current]).toEqual([]);
    rerender(settledPage(["z", "a", "b"], 3, { live: false }));
    rerender(settledPage(["z", "a", "b"], 3));

    expect([...result.current]).toEqual([]);
  });
});
