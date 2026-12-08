"use client";

import { DataTableSortHeader } from "@/components/shared/DataTable";
import { DateCell, IdCell } from "@/components/shared/table_cells";
import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { AccessGroupsCell, ContextCell, CreatedCell, LimitsCell, PriceCell, SourceCell } from "./modelCells";
import type { ModelActionHandlers, ModelActionPermissions } from "./ModelActionsCell";
import type { ModelRow } from "./modelRow";
import { SORTABLE_COLUMNS } from "./modelQuery";
import { ModelActionsWithStatus, ModelNameWithStatus } from "./modelRowStatus";

export interface ModelColumnContext extends ModelActionHandlers {
  readonly permissions: ModelActionPermissions;
  readonly onSelectModel: (id: string) => void;
  readonly onSelectTeam: (id: string) => void;
}

export const MODEL_TABLE_HIDDEN_COLUMNS: VisibilityState = { created: false, updated_at: false };

const sortableHeader = (title: string): ColumnDef<ModelRow>["header"] =>
  function SortableHeader({ column }) {
    return <DataTableSortHeader column={column} title={title} variant="header-cycle" />;
  };

const header = (id: string, title: string): ColumnDef<ModelRow>["header"] =>
  SORTABLE_COLUMNS.has(id) ? sortableHeader(title) : title;

export const getModelColumns = (context: ModelColumnContext): ColumnDef<ModelRow>[] => [
  {
    id: "model",
    accessorFn: (row) => row.modelName,
    meta: { title: "Model", skeleton: "twoLine" },
    header: header("model", "Model"),
    enableSorting: true,
    size: 300,
    minSize: 200,
    cell: ({ row }) => <ModelNameWithStatus row={row.original} />,
  },
  {
    id: "id",
    meta: { title: "Model ID" },
    header: "Model ID",
    enableSorting: false,
    size: 130,
    cell: ({ row }) => (
      <div onClick={(event) => event.stopPropagation()}>
        <IdCell value={row.original.id} onClick={context.onSelectModel} variant="plain" />
      </div>
    ),
  },
  {
    id: "input_cost",
    accessorFn: (row) => row.inputPer1M,
    meta: { title: "Input /1M", numeric: true },
    header: header("input_cost", "Input /1M"),
    enableSorting: true,
    size: 100,
    cell: ({ row }) => <PriceCell value={row.original.inputPer1M} />,
  },
  {
    id: "output_cost",
    meta: { title: "Output /1M", numeric: true },
    header: "Output /1M",
    enableSorting: false,
    size: 100,
    cell: ({ row }) => <PriceCell value={row.original.outputPer1M} />,
  },
  {
    id: "context",
    meta: { title: "Context", numeric: true },
    header: "Context",
    enableSorting: false,
    size: 90,
    cell: ({ row }) => <ContextCell value={row.original.contextWindow} />,
  },
  {
    id: "limits",
    meta: { title: "Limits" },
    header: "Limits",
    enableSorting: false,
    size: 150,
    cell: ({ row }) => <LimitsCell row={row.original} />,
  },
  {
    id: "access_groups",
    meta: { title: "Access groups", skeleton: "chips" },
    header: "Access groups",
    enableSorting: false,
    size: 180,
    cell: ({ row }) => <AccessGroupsCell groups={row.original.accessGroups} />,
  },
  {
    id: "team",
    meta: { title: "Team ID" },
    header: "Team ID",
    enableSorting: false,
    size: 130,
    cell: ({ row }) =>
      row.original.teamId ? (
        <div onClick={(event) => event.stopPropagation()}>
          <IdCell value={row.original.teamId} onClick={context.onSelectTeam} variant="plain" />
        </div>
      ) : (
        <span className="text-muted-foreground">-</span>
      ),
  },
  {
    id: "source",
    accessorFn: (row) => row.isDbModel,
    meta: { title: "Source", skeleton: "twoLine" },
    header: header("source", "Source"),
    enableSorting: true,
    size: 170,
    cell: ({ row }) => <SourceCell row={row.original} />,
  },
  {
    id: "created",
    accessorFn: (row) => row.createdAt,
    meta: { title: "Created", skeleton: "twoLine" },
    header: header("created", "Created"),
    enableSorting: true,
    size: 150,
    cell: ({ row }) => <CreatedCell row={row.original} />,
  },
  {
    id: "updated_at",
    accessorFn: (row) => row.updatedAt,
    meta: { title: "Updated" },
    header: header("updated_at", "Updated"),
    enableSorting: true,
    size: 110,
    cell: ({ row }) => <DateCell value={row.original.updatedAt} precision="date" />,
  },
  {
    id: "actions",
    meta: { title: "Actions", pinned: "right" },
    header: "",
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 170,
    cell: ({ row }) => (
      <ModelActionsWithStatus
        row={row.original}
        permissions={context.permissions}
        onTest={context.onTest}
        onTogglePause={context.onTogglePause}
        onDelete={context.onDelete}
      />
    ),
  },
];
