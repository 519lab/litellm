import { z } from "zod";
import { getSpendString } from "@/utils/dataUtils";

export const STALE_AFTER_MS = 2 * 60 * 60 * 1000;

const healthCheckSchema = z.object({
  model_name: z.string(),
  status: z.string(),
  checked_at: z.string().nullable(),
});

export const latestHealthSchema = z.object({
  latest_health_checks: z.record(z.string(), healthCheckSchema),
});

export const globalSpendSchema = z.object({
  max_budget: z.number().nullable(),
});

export type LatestHealth = z.infer<typeof latestHealthSchema>;

export interface HealthSummary {
  total: number;
  healthy: number;
  failing: readonly string[];
  stale: number;
  lastCheckedAt: number | null;
}

const parseTime = (iso: string | null): number | null => {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

export const summarizeHealth = (health: LatestHealth, now: number): HealthSummary => {
  const checks = Object.values(health.latest_health_checks).map((check) => ({
    ...check,
    at: parseTime(check.checked_at),
  }));
  const times = checks.map((c) => c.at).filter((at): at is number => at !== null);
  return {
    total: checks.length,
    healthy: checks.filter((c) => c.status === "healthy").length,
    failing: [...new Set(checks.filter((c) => c.status !== "healthy").map((c) => c.model_name))].sort(),
    stale: checks.filter((c) => c.at === null || now - c.at > STALE_AFTER_MS).length,
    lastCheckedAt: times.length > 0 ? Math.max(...times) : null,
  };
};

const pad = (n: number): string => String(n).padStart(2, "0");
const isoDay = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const monthToDate = (now: Date): { start_date: string; end_date: string } => ({
  start_date: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)),
  end_date: isoDay(now),
});

export const formatAgo = (then: number, now: number): string => {
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
};

const rateDigits = (perSecond: number): number => {
  if (perSecond >= 10) return 0;
  if (perSecond >= 1) return 1;
  return 2;
};

export const formatRate = (perSecond: number): string => perSecond.toFixed(rateDigits(perSecond));

export const errorTone = (ratio: number): "ok" | "warn" | "err" => {
  if (ratio >= 0.05) return "err";
  if (ratio > 0) return "warn";
  return "ok";
};

export const formatPercent = (ratio: number): string => `${(ratio * 100).toFixed(ratio > 0 && ratio < 0.01 ? 2 : 1)}%`;

export const formatUsd = (amount: number): string => {
  if (amount > 0 && amount < 0.01) return getSpendString(amount, 4);
  return amount.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
};
