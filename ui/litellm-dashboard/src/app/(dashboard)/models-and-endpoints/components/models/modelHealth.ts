import { z } from "zod";
import { type LatestHealth, STALE_AFTER_MS } from "@/components/TelemetryRail/telemetry";
import type { ModelRow } from "./modelRow";

export type ModelHealth =
  | { readonly kind: "unchecked" }
  | { readonly kind: "healthy" | "unhealthy"; readonly checkedAt: number | null; readonly stale: boolean };

const parseTime = (iso: string | null): number | null => {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

export const modelHealth = (
  health: LatestHealth | null | undefined,
  row: Pick<ModelRow, "id" | "modelName">,
  now: number,
): ModelHealth => {
  const checks = health?.latest_health_checks;
  const check = checks?.[row.id] ?? checks?.[row.modelName];
  if (!check) return { kind: "unchecked" };
  const checkedAt = parseTime(check.checked_at);
  return {
    kind: check.status === "healthy" ? "healthy" : "unhealthy",
    checkedAt,
    stale: checkedAt === null || now - checkedAt > STALE_AFTER_MS,
  };
};

export type TestOutcome =
  | { readonly kind: "running" }
  | { readonly kind: "passed"; readonly ms: number }
  | { readonly kind: "failed"; readonly message: string };

const healthResponseSchema = z.object({
  healthy_count: z.number().catch(0),
  unhealthy_count: z.number().catch(0),
  unhealthy_endpoints: z.array(z.object({ error: z.unknown().optional() }).passthrough()).catch([]),
});

const MAX_ERROR_LENGTH = 120;

const firstLine = (error: unknown): string => {
  const text = typeof error === "string" ? error : "Health check failed";
  const line = text.split("\n").find((part) => part.trim() !== "") ?? "Health check failed";
  return line.length > MAX_ERROR_LENGTH ? `${line.slice(0, MAX_ERROR_LENGTH)}…` : line;
};

export const toTestOutcome = (response: unknown, ms: number): TestOutcome => {
  const parsed = healthResponseSchema.safeParse(response);
  if (!parsed.success) return { kind: "failed", message: "Unexpected health check response" };
  if (parsed.data.unhealthy_count > 0 || parsed.data.healthy_count === 0) {
    return { kind: "failed", message: firstLine(parsed.data.unhealthy_endpoints[0]?.error) };
  }
  return { kind: "passed", ms };
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

export const testOutcomeFromError = (error: unknown): TestOutcome => {
  const message = error instanceof Error ? error.message : "";
  const body = parseJson(message);
  if (healthResponseSchema.safeParse(body).success) {
    const outcome = toTestOutcome(body, 0);
    if (outcome.kind === "failed") return outcome;
  }
  return { kind: "failed", message: firstLine(message || "Health check failed") };
};
