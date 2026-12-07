import type { ColumnFiltersState, SortingState } from "@tanstack/react-table";
import type { ModelInfoFilters } from "@/components/networking";

export type ModelView = "all" | "current_team";
export type TeamScope = { readonly kind: "personal" } | { readonly kind: "team"; readonly teamId: string };

export interface ModelTableQuery {
  readonly teamId?: string;
  readonly search?: string;
  readonly sortBy?: string;
  readonly sortOrder?: "asc" | "desc";
  readonly filters: ModelInfoFilters;
}

export const ACCESS_GROUP_FILTER = "access_group";
export const MODEL_GROUP_FILTER = "model_group";

const SERVER_SORT_FIELD: Readonly<Record<string, string>> = {
  model: "model_name",
  input_cost: "costs",
  source: "status",
  created: "created_at",
  updated_at: "updated_at",
};

export const SORTABLE_COLUMNS: ReadonlySet<string> = new Set(Object.keys(SERVER_SORT_FIELD));

const filterValue = (filters: ColumnFiltersState, id: string): string | undefined => {
  const value = filters.find((filter) => filter.id === id)?.value;
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
};

interface ModelTableState {
  readonly scope: TeamScope;
  readonly view: ModelView;
  readonly search: string;
  readonly provider: string | null;
  readonly columnFilters: ColumnFiltersState;
  readonly sorting: SortingState;
}

export const toModelTableQuery = (state: ModelTableState): ModelTableQuery => {
  const sort = state.sorting[0];
  const sortBy = sort ? SERVER_SORT_FIELD[sort.id] : undefined;
  const sortOrder = sort?.desc ? "desc" : "asc";
  return {
    teamId: state.scope.kind === "team" ? state.scope.teamId : undefined,
    search: state.search.trim() || undefined,
    sortBy,
    sortOrder: sortBy ? sortOrder : undefined,
    filters: {
      provider: state.provider ?? undefined,
      accessGroup: filterValue(state.columnFilters, ACCESS_GROUP_FILTER),
      model: filterValue(state.columnFilters, MODEL_GROUP_FILTER),
      directAccess: state.scope.kind === "personal" && state.view === "current_team" ? true : undefined,
    },
  };
};
