"use client";

import { useTeams } from "@/app/(dashboard)/hooks/teams/useTeams";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import DeleteResourceModal from "@/components/common_components/DeleteResourceModal";
import ModelSettingsModal from "@/components/model_dashboard/ModelSettingsModal/ModelSettingsModal";
import { DataTable, DataTableToolbar } from "@/components/shared/DataTable";
import { useLatestHealth } from "@/components/TelemetryRail/useTelemetry";
import { Button } from "@/components/ui/button";
import { isAdminRole, isProxyAdminRole } from "@/utils/roles";
import { RotateCcw, Settings } from "lucide-react";
import { useMemo, useState } from "react";
import { useModelsInfo } from "../../hooks/models/useModels";
import { getModelColumns, MODEL_TABLE_HIDDEN_COLUMNS } from "./models/modelColumns";
import { ModelFilterDrawer, MODEL_FILTER_LABELS } from "./models/ModelFilterDrawer";
import { modelHealth } from "./models/modelHealth";
import { toModelRows } from "./models/modelRow";
import { ModelScopeBar } from "./models/ModelScopeBar";
import { ProviderChips } from "./models/ProviderChips";
import { useModelActions } from "./models/useModelActions";
import { useModelTableState } from "./models/useModelTableState";

interface AllModelsTabProps {
  readonly availableModelGroups: readonly string[];
  readonly availableModelAccessGroups: readonly string[];
  readonly setSelectedModelId: (id: string) => void;
  readonly setSelectedTeamId: (id: string) => void;
}

const AllModelsTab = ({
  availableModelGroups,
  availableModelAccessGroups,
  setSelectedModelId,
  setSelectedTeamId,
}: AllModelsTabProps) => {
  const { accessToken, userId, userRole } = useAuthorized();
  const { data: teams } = useTeams();
  const state = useModelTableState();
  const actions = useModelActions(accessToken);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { query, pagination } = state;
  const { data, isPending, isFetching, refetch } = useModelsInfo(
    pagination.pageIndex + 1,
    pagination.pageSize,
    query.search,
    undefined,
    query.teamId,
    query.sortBy,
    query.sortOrder,
    query.filters,
  );
  const showHealth = Boolean(accessToken) && isAdminRole(userRole ?? "");
  const { data: health, dataUpdatedAt } = useLatestHealth(showHealth);

  const rows = useMemo(() => toModelRows(data?.data ?? []), [data]);
  const columns = useMemo(() => {
    const now = dataUpdatedAt;
    return getModelColumns({
      permissions: { isAdmin: isProxyAdminRole(userRole ?? ""), userId: userId ?? null },
      healthFor: showHealth ? (row) => modelHealth(health, row, now) : null,
      now,
      outcomes: actions.outcomes,
      pausingId: actions.pausingId,
      onSelectModel: setSelectedModelId,
      onSelectTeam: setSelectedTeamId,
      onTest: (row) => void actions.test(row),
      onTogglePause: (row, blocked) => void actions.togglePause(row, blocked),
      onDelete: actions.setDeleteTarget,
    });
  }, [userRole, userId, showHealth, health, dataUpdatedAt, actions, setSelectedModelId, setSelectedTeamId]);

  const target = actions.deleteTarget;

  return (
    <div className="flex flex-col gap-4 py-2">
      <ModelScopeBar
        teams={teams ?? []}
        scope={state.scope}
        onScopeChange={state.setScope}
        view={state.view}
        onViewChange={state.setView}
      />
      <ProviderChips counts={data?.provider_counts ?? {}} selected={state.provider} onSelect={state.setProvider} />
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        defaultColumnVisibility={MODEL_TABLE_HIDDEN_COLUMNS}
        sortingMode="server"
        sorting={state.sorting}
        onSortingChange={state.onSortingChange}
        paginationMode="server"
        pagination={pagination}
        onPaginationChange={state.setPagination}
        rowCount={data?.total_count ?? 0}
        filterMode="server"
        columnFilters={state.columnFilters}
        onColumnFiltersChange={state.onColumnFiltersChange}
        enableColumnResizing
        columnResizeMode="onChange"
        isLoading={isPending}
        loadingMessage="Loading models..."
        noDataMessage="No models match these filters"
        onRowClick={(row) => setSelectedModelId(row.id)}
        size="compact"
        toolbar={(table) => (
          <>
            <DataTableToolbar
              table={table}
              searchValue={state.searchInput}
              onSearchChange={state.setSearch}
              searchPlaceholder="Search model names…"
              onRefresh={() => void refetch()}
              isRefreshing={isFetching}
              onOpenFilters={() => setFiltersOpen(true)}
              filterLabels={MODEL_FILTER_LABELS}
            >
              <Button variant="ghost" size="sm" onClick={state.reset}>
                <RotateCcw />
                Reset
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Model settings"
                title="Model Settings"
                onClick={() => setSettingsOpen(true)}
              >
                <Settings />
              </Button>
            </DataTableToolbar>
            <ModelFilterDrawer
              table={table}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              modelGroups={availableModelGroups}
              accessGroups={availableModelAccessGroups}
            />
          </>
        )}
      />
      <DeleteResourceModal
        isOpen={target !== null}
        title="Delete Model"
        alertMessage="This action cannot be undone."
        message="Are you sure you want to delete this model?"
        resourceInformationTitle="Model Information"
        resourceInformation={
          target
            ? [
                { label: "Model Name", value: target.displayName || "Not Set" },
                { label: "LiteLLM Model Name", value: target.litellmModel || "Not Set" },
                { label: "Provider", value: target.provider },
                { label: "Created By", value: target.createdBy || "Not Set" },
              ]
            : []
        }
        onCancel={() => actions.setDeleteTarget(null)}
        onOk={() => void actions.confirmDelete()}
        confirmLoading={actions.deleting}
      />
      <ModelSettingsModal
        isVisible={settingsOpen}
        onCancel={() => setSettingsOpen(false)}
        onSuccess={() => setSettingsOpen(false)}
      />
    </div>
  );
};

export default AllModelsTab;
