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

describe("useFreshRowIds", () => {
  const render = (initial: { ids: string[]; scope: string; enabled: boolean }) =>
    renderHook(({ ids, scope, enabled }) => useFreshRowIds(ids, scope, enabled), { initialProps: initial });

  it("highlights nothing on the first load", () => {
    const { result } = render({ ids: ["a", "b"], scope: "page-1", enabled: true });
    expect([...result.current]).toEqual([]);
  });

  it("highlights only the rows a refresh of the same view added", () => {
    const { result, rerender } = render({ ids: ["b", "c"], scope: "page-1", enabled: true });

    rerender({ ids: ["a", "b", "c"], scope: "page-1", enabled: true });

    expect([...result.current]).toEqual(["a"]);
  });

  it("highlights nothing when the rows change because the view changed", () => {
    const { result, rerender } = render({ ids: ["b", "c"], scope: "page-1", enabled: true });

    rerender({ ids: ["x", "y"], scope: "page-2", enabled: true });

    expect([...result.current]).toEqual([]);
  });

  it("keeps the last refresh's highlight while the rows stay the same", () => {
    const { result, rerender } = render({ ids: ["b"], scope: "page-1", enabled: true });
    rerender({ ids: ["a", "b"], scope: "page-1", enabled: true });

    rerender({ ids: ["a", "b"], scope: "page-1", enabled: true });

    expect([...result.current]).toEqual(["a"]);
  });

  it("highlights nothing while live tail is off", () => {
    const { result, rerender } = render({ ids: ["b"], scope: "page-1", enabled: false });

    rerender({ ids: ["a", "b"], scope: "page-1", enabled: false });

    expect([...result.current]).toEqual([]);
  });
});
