"use client";

import { DEBOUNCE_WAIT_MS } from "@/utils/debounceConstants";
import { useDebouncedValue } from "@tanstack/react-pacer/debouncer";
import type { ColumnFiltersState, OnChangeFn, PaginationState, SortingState } from "@tanstack/react-table";
import { useCallback, useMemo, useState } from "react";
import { type ModelView, type TeamScope, toModelTableQuery } from "./modelQuery";

export const MODEL_PAGE_SIZE = 50;
const FIRST_PAGE: PaginationState = { pageIndex: 0, pageSize: MODEL_PAGE_SIZE };

export function useModelTableState() {
  const [scope, setScopeState] = useState<TeamScope>({ kind: "personal" });
  const [view, setViewState] = useState<ModelView>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search] = useDebouncedValue(searchInput, { wait: DEBOUNCE_WAIT_MS });
  const [provider, setProviderState] = useState<string | null>(null);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>(FIRST_PAGE);

  const toFirstPage = useCallback(() => setPagination((prev) => ({ ...prev, pageIndex: 0 })), []);

  const withFirstPage = useCallback(
    <T>(setter: (value: T) => void) =>
      (value: T) => {
        setter(value);
        toFirstPage();
      },
    [toFirstPage],
  );

  const setScope = useMemo(() => withFirstPage(setScopeState), [withFirstPage]);
  const setView = useMemo(() => withFirstPage(setViewState), [withFirstPage]);
  const setSearch = useMemo(() => withFirstPage(setSearchInput), [withFirstPage]);
  const setProvider = useMemo(() => withFirstPage(setProviderState), [withFirstPage]);
  const onSortingChange = useMemo<OnChangeFn<SortingState>>(() => withFirstPage(setSorting), [withFirstPage]);
  const onColumnFiltersChange = useMemo<OnChangeFn<ColumnFiltersState>>(
    () => withFirstPage(setColumnFilters),
    [withFirstPage],
  );

  const reset = useCallback(() => {
    setScopeState({ kind: "personal" });
    setViewState("all");
    setSearchInput("");
    setProviderState(null);
    setColumnFilters([]);
    setSorting([]);
    setPagination(FIRST_PAGE);
  }, []);

  const query = useMemo(
    () => toModelTableQuery({ scope, view, search, provider, columnFilters, sorting }),
    [scope, view, search, provider, columnFilters, sorting],
  );

  return {
    scope,
    setScope,
    view,
    setView,
    searchInput,
    setSearch,
    provider,
    setProvider,
    columnFilters,
    onColumnFiltersChange,
    sorting,
    onSortingChange,
    pagination,
    setPagination,
    reset,
    query,
  };
}
