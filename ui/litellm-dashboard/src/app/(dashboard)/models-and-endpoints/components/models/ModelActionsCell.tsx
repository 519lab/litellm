"use client";

import { CellTooltip } from "@/components/shared/table_cells/cell_tooltip";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cva.config";
import { Trash2 } from "lucide-react";
import type { TestOutcome } from "./modelHealth";
import type { ModelRow } from "./modelRow";

export interface ModelActionPermissions {
  readonly isAdmin: boolean;
  readonly userId: string | null;
}

export interface ModelActionHandlers {
  readonly onTest: (row: ModelRow) => void;
  readonly onTogglePause: (row: ModelRow, blocked: boolean) => void;
  readonly onDelete: (row: ModelRow) => void;
}

interface ModelActionsCellProps extends ModelActionHandlers {
  readonly row: ModelRow;
  readonly permissions: ModelActionPermissions;
  readonly outcome: TestOutcome | undefined;
  readonly pausing: boolean;
}

const pauseTooltip = (row: ModelRow, isAdmin: boolean): string => {
  if (!row.isDbModel) return "Config models cannot be paused from the dashboard. Pause is DB-backed.";
  if (!isAdmin) return "Only proxy admins can pause or resume a model.";
  return row.blocked ? "Resume model: restore normal routing." : "Pause model: stop routing requests until resumed.";
};

const deleteTooltip = (row: ModelRow, canDelete: boolean): string => {
  if (!row.isDbModel) return "Config model cannot be deleted on the dashboard. Please delete it from the config file.";
  return canDelete ? "Delete model" : "Only proxy admins or the model's creator can delete it.";
};

function TestResult({ outcome }: { readonly outcome: TestOutcome | undefined }) {
  if (!outcome || outcome.kind === "running") return null;
  const passed = outcome.kind === "passed";
  return (
    <span
      className={cn("max-w-[24ch] truncate font-mono text-[10px]", passed ? "text-ok" : "text-err")}
      title={passed ? undefined : outcome.message}
      aria-live="polite"
    >
      {passed ? `OK · ${Math.round(outcome.ms)}ms` : outcome.message}
    </span>
  );
}

export function ModelActionsCell({
  row,
  permissions,
  outcome,
  pausing,
  onTest,
  onTogglePause,
  onDelete,
}: ModelActionsCellProps) {
  const canDelete = row.isDbModel && (permissions.isAdmin || row.createdBy === permissions.userId);
  const canPause = row.isDbModel && permissions.isAdmin;
  const testing = outcome?.kind === "running";
  return (
    <div className="flex flex-col items-end gap-1" onClick={(event) => event.stopPropagation()}>
      <div className="flex items-center gap-2">
        {permissions.isAdmin ? (
          <Button variant="outline" size="xs" disabled={testing} onClick={() => onTest(row)}>
            {testing ? "Testing…" : "Test"}
          </Button>
        ) : null}
        <CellTooltip
          content={pauseTooltip(row, permissions.isAdmin)}
          trigger={
            <span>
              <Switch
                size="sm"
                checked={!row.blocked}
                disabled={!canPause || pausing}
                aria-label={row.blocked ? "Resume model" : "Pause model"}
                onCheckedChange={(checked) => onTogglePause(row, !checked)}
              />
            </span>
          }
        />
        <CellTooltip
          content={deleteTooltip(row, canDelete)}
          trigger={
            <span>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Delete model"
                disabled={!canDelete}
                className="hover:text-destructive"
                onClick={() => onDelete(row)}
              >
                <Trash2 />
              </Button>
            </span>
          }
        />
      </div>
      <TestResult outcome={outcome} />
    </div>
  );
}
