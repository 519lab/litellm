"use client";

import { DataTableFilterDrawer, DataTableFilterField } from "@/components/shared/DataTable";
import { SearchSelect } from "@/components/shared/SearchSelect";
import type { Table } from "@tanstack/react-table";
import { ACCESS_GROUP_FILTER, MODEL_GROUP_FILTER } from "./modelQuery";
import type { ModelRow } from "./modelRow";

export const MODEL_FILTER_LABELS: Record<string, string> = {
  [MODEL_GROUP_FILTER]: "Public model name",
  [ACCESS_GROUP_FILTER]: "Access group",
};

interface ModelFilterDrawerProps {
  readonly table: Table<ModelRow>;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly modelGroups: readonly string[];
  readonly accessGroups: readonly string[];
}

const toOptions = (values: readonly string[]) => values.map((value) => ({ label: value, value }));

export function ModelFilterDrawer({ table, open, onOpenChange, modelGroups, accessGroups }: ModelFilterDrawerProps) {
  return (
    <DataTableFilterDrawer
      table={table}
      open={open}
      onOpenChange={onOpenChange}
      title="Filters"
      description="Narrow down models"
    >
      {({ get, set }) => (
        <>
          <DataTableFilterField label="Public model name">
            <SearchSelect
              options={toOptions(modelGroups)}
              value={(get(MODEL_GROUP_FILTER) as string) || undefined}
              onValueChange={(value) => set(MODEL_GROUP_FILTER, value)}
              placeholder="Select a model…"
              emptyText="No models found"
            />
          </DataTableFilterField>
          <DataTableFilterField label="Access group">
            <SearchSelect
              options={toOptions(accessGroups)}
              value={(get(ACCESS_GROUP_FILTER) as string) || undefined}
              onValueChange={(value) => set(ACCESS_GROUP_FILTER, value)}
              placeholder="Select an access group…"
              emptyText="No access groups found"
            />
          </DataTableFilterField>
        </>
      )}
    </DataTableFilterDrawer>
  );
}
