"use client";

import NotificationsManager from "@/components/molecules/notifications_manager";
import { individualModelHealthCheckCall, modelDeleteCall, modelPatchUpdateCall } from "@/components/networking";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { type TestOutcome, testOutcomeFromError, toTestOutcome } from "./modelHealth";
import type { ModelRow } from "./modelRow";

export const MODEL_LIST_KEY = ["models", "list"] as const;
export const LATEST_HEALTH_KEY = ["get", "/health/latest"] as const;

export function useModelActions(accessToken: string | null, now: () => number = Date.now) {
  const queryClient = useQueryClient();
  const [outcomes, setOutcomes] = useState<Readonly<Record<string, TestOutcome>>>({});
  const [pausingId, setPausingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ModelRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const setOutcome = useCallback(
    (id: string, outcome: TestOutcome) => setOutcomes((prev) => ({ ...prev, [id]: outcome })),
    [],
  );

  const test = useCallback(
    async (row: ModelRow) => {
      if (!accessToken) return;
      setOutcome(row.id, { kind: "running" });
      const started = now();
      try {
        const response: unknown = await individualModelHealthCheckCall(accessToken, row.id);
        setOutcome(row.id, toTestOutcome(response, now() - started));
      } catch (error) {
        setOutcome(row.id, testOutcomeFromError(error));
      }
      await queryClient.invalidateQueries({ queryKey: LATEST_HEALTH_KEY });
    },
    [accessToken, now, queryClient, setOutcome],
  );

  const togglePause = useCallback(
    async (row: ModelRow, blocked: boolean) => {
      if (!accessToken) return;
      setPausingId(row.id);
      try {
        await modelPatchUpdateCall(accessToken, { blocked }, row.id);
        NotificationsManager.success(blocked ? "Model paused" : "Model resumed");
        await queryClient.invalidateQueries({ queryKey: MODEL_LIST_KEY });
      } catch (error) {
        NotificationsManager.fromBackend(error);
      } finally {
        setPausingId(null);
      }
    },
    [accessToken, queryClient],
  );

  const confirmDelete = useCallback(async () => {
    if (!accessToken || !deleteTarget) return;
    setDeleting(true);
    try {
      await modelDeleteCall(accessToken, deleteTarget.id);
      NotificationsManager.success("Model deleted successfully");
      await queryClient.invalidateQueries({ queryKey: MODEL_LIST_KEY });
    } catch (error) {
      NotificationsManager.fromBackend(error);
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }, [accessToken, deleteTarget, queryClient]);

  return { outcomes, pausingId, deleteTarget, setDeleteTarget, deleting, test, togglePause, confirmDelete };
}
