import type { GuardrailInformation, GuardrailMode } from "./guardrailTypes";

const firstString = (value: unknown): string | null => {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return null;
};

const modeValues = (mode: GuardrailMode): readonly unknown[] => {
  if (mode == null) return [];
  if (typeof mode === "string") return [mode];
  if (Array.isArray(mode)) return mode;
  if (!("default" in mode)) return [];
  const fallback = mode.default;
  return Array.isArray(fallback) ? fallback : [fallback];
};

const resolveMode = (mode: GuardrailMode): string | null => {
  if (mode == null || typeof mode === "string" || Array.isArray(mode)) return firstString(mode);
  return "default" in mode ? firstString(mode.default) : null;
};

export const modeMatches = (mode: GuardrailMode, target: string): boolean => modeValues(mode).includes(target);

export const formatMode = (mode: GuardrailMode): string => {
  const resolved = resolveMode(mode);
  return resolved ? resolved.replace(/_/g, "-").toUpperCase() : "—";
};

export const formatDurationMs = (seconds: number): string => `${Math.round(seconds * 1000)}ms`;

export const getTotalMasked = (entry: GuardrailInformation): number =>
  Object.values(entry.masked_entity_count || {}).reduce(
    (sum, count) => sum + (typeof count === "number" ? count : 0),
    0,
  );

export const isEntrySuccess = (entry: GuardrailInformation): boolean =>
  (entry.guardrail_status ?? "").toLowerCase() === "success";

export type Tone = "ok" | "warn" | "err" | "info" | "neutral";

export const riskTone = (score: number): Tone => {
  if (score <= 3) return "ok";
  if (score <= 6) return "warn";
  return "err";
};

export const getRiskScore = (entry: GuardrailInformation): number | null => {
  if (!isEntrySuccess(entry)) return null;
  if (entry.risk_score != null) return entry.risk_score;

  const totalMasked = getTotalMasked(entry);
  const patternsChecked = entry.patterns_checked ?? 0;
  const confidence = entry.confidence_score ?? 0;
  if (patternsChecked === 0 && confidence === 0) return 0;

  const matchRatio = patternsChecked > 0 ? totalMasked / patternsChecked : 0;
  const raw = matchRatio * 7 + confidence * 3;
  const floored = totalMasked > 0 ? Math.max(raw, 2) : raw;
  return Math.min(10, Math.round(floored * 10) / 10);
};

export const getDisplayName = (entry: GuardrailInformation): string => entry.policy_template || entry.guardrail_name;

export const matchCountLabel = (entry: GuardrailInformation): string | null => {
  const totalMasked = getTotalMasked(entry);
  if (entry.patterns_checked != null) return `${totalMasked}/${entry.patterns_checked} matched`;
  return totalMasked > 0 ? `${totalMasked} matched` : null;
};

export type TimelineEntry =
  | { type: "request" | "response"; label: string; offsetMs: number }
  | { type: "llm"; label: string; offsetMs: number | null; skipped: boolean }
  | { type: "guardrail"; label: string; offsetMs: number; isSuccess: boolean };

const STAGES = [
  { label: "Pre-call", matches: (mode: GuardrailMode) => modeMatches(mode, "pre_call") },
  { label: "During-call", matches: (mode: GuardrailMode) => modeMatches(mode, "during_call") },
  {
    label: "Post-call",
    matches: (mode: GuardrailMode) => modeMatches(mode, "post_call") || modeMatches(mode, "logging_only"),
  },
] as const;

export interface RequestOutcome {
  endTime?: number;
  failed?: boolean;
}

const blockedBeforeModel = (pre: readonly GuardrailInformation[], request: RequestOutcome): boolean =>
  Boolean(request.failed) && pre.some((entry) => entry.guardrail_status === "guardrail_intervened");

const llmItem = (
  pre: readonly GuardrailInformation[],
  llmEnd: number | undefined,
  request: RequestOutcome,
  offset: (time: number) => number,
): TimelineEntry => {
  if (blockedBeforeModel(pre, request)) {
    return { type: "llm", label: "LLM call skipped: blocked by a pre-call guardrail", offsetMs: null, skipped: true };
  }
  return { type: "llm", label: "LLM call", offsetMs: llmEnd === undefined ? null : offset(llmEnd), skipped: false };
};

export const buildTimeline = (
  entries: readonly GuardrailInformation[],
  request: RequestOutcome = {},
): readonly TimelineEntry[] => {
  if (entries.length === 0) return [];
  const sorted = [...entries].sort((a, b) => (a.start_time ?? 0) - (b.start_time ?? 0));
  const baseTime = sorted[0].start_time;
  const offset = (time: number) => Math.round((time - baseTime) * 1000);
  const [pre, during, post] = STAGES.map((stage) => sorted.filter((entry) => stage.matches(entry.guardrail_mode)));
  const guardrailItems = (stageEntries: GuardrailInformation[], label: string): TimelineEntry[] =>
    stageEntries.map((entry) => ({
      type: "guardrail",
      label: `${label} guardrail: ${getDisplayName(entry)}`,
      offsetMs: offset(entry.end_time),
      isSuccess: isEntrySuccess(entry),
    }));

  const firstPostStart = post.length > 0 ? Math.min(...post.map((entry) => entry.start_time)) : undefined;
  const llmEnd = firstPostStart ?? request.endTime;
  const responseTime = Math.max(request.endTime ?? -Infinity, ...sorted.map((entry) => entry.end_time));

  return [
    { type: "request", label: "Request received", offsetMs: 0 },
    ...guardrailItems(pre, STAGES[0].label),
    llmItem(pre, llmEnd, request, offset),
    ...guardrailItems(during, STAGES[1].label),
    ...guardrailItems(post, STAGES[2].label),
    { type: "response", label: "Response returned", offsetMs: offset(responseTime) },
  ];
};

export const parseRequestTime = (value: string | undefined): number | undefined => {
  const ms = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(ms) ? ms / 1000 : undefined;
};
