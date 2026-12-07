"use client";

import { DataTableSortHeader } from "@/components/shared/DataTable";
import { DateCell, IdCell } from "@/components/shared/table_cells";
import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import {
  AccessGroupsCell,
  ContextCell,
  CreatedCell,
  LimitsCell,
  ModelNameCell,
  PriceCell,
  SourceCell,
} from "./modelCells";
import { ModelActionsCell, type ModelActionHandlers, type ModelActionPermissions } from "./ModelActionsCell";
import type { ModelHealth, TestOutcome } from "./modelHealth";
import type { ModelRow } from "./modelRow";
import { SORTABLE_COLUMNS } from "./modelQuery";

export interface ModelColumnContext extends ModelActionHandlers {
  readonly permissions: ModelActionPermissions;
  readonly healthFor: ((row: ModelRow) => ModelHealth) | null;
  readonly now: number;
  readonly outcomes: Readonly<Record<string, TestOutcome>>;
  readonly pausingId: string | null;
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
    meta: { title: "Model", skeleton: "twoLine" },
    header: header("model", "Model"),
    enableSorting: true,
    size: 300,
    minSize: 200,
    cell: ({ row }) => (
      <ModelNameCell row={row.original} health={context.healthFor?.(row.original) ?? null} now={context.now} />
    ),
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
    meta: { title: "Source", skeleton: "twoLine" },
    header: header("source", "Source"),
    enableSorting: true,
    size: 170,
    cell: ({ row }) => <SourceCell row={row.original} />,
  },
  {
    id: "created",
    meta: { title: "Created", skeleton: "twoLine" },
    header: header("created", "Created"),
    enableSorting: true,
    size: 150,
    cell: ({ row }) => <CreatedCell row={row.original} />,
  },
  {
    id: "updated_at",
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
      <ModelActionsCell
        row={row.original}
        permissions={context.permissions}
        outcome={context.outcomes[row.original.id]}
        pausing={context.pausingId === row.original.id}
        onTest={context.onTest}
        onTogglePause={context.onTogglePause}
        onDelete={context.onDelete}
      />
    ),
  },
];
