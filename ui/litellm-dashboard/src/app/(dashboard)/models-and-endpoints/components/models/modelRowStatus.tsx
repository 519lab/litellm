"use client";

import { createContext, useContext } from "react";
import { ModelNameCell } from "./modelCells";
import { ModelActionsCell, type ModelActionHandlers, type ModelActionPermissions } from "./ModelActionsCell";
import type { ModelHealth, TestOutcome } from "./modelHealth";
import type { ModelRow } from "./modelRow";

export interface ModelRowStatus {
  readonly healthFor: ((row: ModelRow) => ModelHealth) | null;
  readonly now: number;
  readonly outcomes: Readonly<Record<string, TestOutcome>>;
  readonly pausingId: string | null;
}

export const ModelRowStatusContext = createContext<ModelRowStatus>({
  healthFor: null,
  now: 0,
  outcomes: {},
  pausingId: null,
});

export function ModelNameWithStatus({ row }: { readonly row: ModelRow }) {
  const { healthFor, now } = useContext(ModelRowStatusContext);
  return <ModelNameCell row={row} health={healthFor?.(row) ?? null} now={now} />;
}

interface ModelActionsWithStatusProps extends ModelActionHandlers {
  readonly row: ModelRow;
  readonly permissions: ModelActionPermissions;
}

export function ModelActionsWithStatus(props: ModelActionsWithStatusProps) {
  const { outcomes, pausingId } = useContext(ModelRowStatusContext);
  return <ModelActionsCell {...props} outcome={outcomes[props.row.id]} pausing={pausingId === props.row.id} />;
}
