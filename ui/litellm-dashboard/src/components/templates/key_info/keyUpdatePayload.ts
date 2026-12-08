import { mapDisplayToInternalNames } from "../../callback_info_helpers";
import type { KeyResponse } from "../../key_team_helpers/key_list";

type ObjectPermission = Readonly<Record<string, unknown>>;

interface McpServersAndGroups {
  readonly servers?: readonly string[] | null;
  readonly accessGroups?: readonly string[] | null;
  readonly toolsets?: readonly string[] | null;
}

interface AgentsAndGroups {
  readonly agents?: readonly string[] | null;
  readonly accessGroups?: readonly string[] | null;
}

export interface KeyUpdateFormValues {
  readonly token?: string;
  readonly metadata?: string | Readonly<Record<string, unknown>> | null;
  readonly tags?: readonly string[] | null;
  readonly guardrails?: readonly string[] | null;
  readonly prompts?: readonly string[] | null;
  readonly logging_settings?: readonly unknown[] | null;
  readonly disabled_callbacks?: readonly string[] | null;
  readonly disable_global_guardrails?: boolean | null;
  readonly object_permission?: ObjectPermission | null;
  readonly vector_stores?: readonly string[] | null;
  readonly mcp_servers_and_groups?: McpServersAndGroups | null;
  readonly mcp_tool_permissions?: Readonly<Record<string, readonly string[]>> | null;
  readonly agents_and_groups?: AgentsAndGroups | null;
  readonly budget_duration?: string | null;
  readonly [field: string]: unknown;
}

export type KeyUpdatePayload = Readonly<Record<string, unknown>>;

export type KeyUpdatePayloadResult =
  | { readonly kind: "ok"; readonly payload: KeyUpdatePayload }
  | { readonly kind: "invalid_metadata_json"; readonly error: unknown };

// Premium fields (from LiteLLM_ManagementEndpoint_MetadataFields_Premium in
// litellm/proxy/_types.py) that the key-edit form submits as arrays/strings, where
// "empty" means "unset". The loop below drops them when they're empty-and-were-empty
// so a non-premium edit of unrelated fields doesn't trip the server's premium gate.
//
// Boolean premium fields (e.g. disable_global_guardrails) do NOT belong here: false is
// a real value, not "empty", so isEmptyValue(false) is false and the loop would never
// drop it — we'd resend false on every edit and trip the gate. Booleans get their own
// "send only when changed" guard instead (see disable_global_guardrails below).
export const PREMIUM_METADATA_FIELDS = [
  "policies",
  "guardrails",
  "prompts",
  "tags",
  "allowed_passthrough_routes",
] as const;

const FIELDS_MOVED_OUT_OF_TOP_LEVEL = [
  "tags",
  "logging_settings",
  "vector_stores",
  "mcp_servers_and_groups",
  "mcp_tool_permissions",
  "agents_and_groups",
] as const;

const BUDGET_DURATIONS: ReadonlyMap<string, string> = new Map([
  ["daily", "24h"],
  ["weekly", "7d"],
  ["monthly", "30d"],
]);

const isEmptyArray = (value: unknown): boolean => Array.isArray(value) && value.length === 0;

const isBlankString = (value: unknown): boolean => typeof value === "string" && value.trim() === "";

export const isEmptyValue = (value: unknown): boolean => value == null || isEmptyArray(value) || isBlankString(value);

const emptyStringToNull = (value: unknown): unknown => (value === "" ? null : value);

const omitKeys = (source: object, keys: ReadonlySet<string>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(source).filter(([key]) => !keys.has(key)));

const previousPremiumValue = (currentKey: KeyResponse, field: string): unknown =>
  currentKey.metadata?.[field] ?? Reflect.get(currentKey, field);

export function droppedFields(
  values: KeyUpdateFormValues,
  currentKey: KeyResponse,
  canEditGuardrails: boolean,
): ReadonlySet<string> {
  const unprivileged = canEditGuardrails ? [] : ["guardrails", "prompts"];
  const emptyPremium = PREMIUM_METADATA_FIELDS.filter(
    (field) => isEmptyValue(values[field]) && isEmptyValue(previousPremiumValue(currentKey, field)),
  );
  const unchangedGlobalGuardrails =
    Boolean(values.disable_global_guardrails) === Boolean(currentKey.metadata?.disable_global_guardrails)
      ? ["disable_global_guardrails"]
      : [];
  return new Set([...unprivileged, ...emptyPremium, ...unchangedGlobalGuardrails]);
}

export function buildObjectPermission(
  values: KeyUpdateFormValues,
  currentKey: KeyResponse,
): ObjectPermission | null | undefined {
  const current = currentKey.object_permission;
  const hasVectorStores = values.vector_stores !== undefined;
  const withVectorStores = hasVectorStores ? { ...current, vector_stores: values.vector_stores || [] } : current;
  const mcp = values.mcp_servers_and_groups;
  const untouchedMcp = hasVectorStores ? withVectorStores : values.object_permission;
  const withMcp =
    mcp !== undefined
      ? {
          ...withVectorStores,
          mcp_servers: mcp?.servers || [],
          mcp_access_groups: mcp?.accessGroups || [],
          mcp_toolsets: mcp?.toolsets || [],
        }
      : untouchedMcp;
  const toolPermissions = values.mcp_tool_permissions || {};
  const withToolPermissions =
    values.mcp_tool_permissions !== undefined && Object.keys(toolPermissions).length > 0
      ? { ...withMcp, mcp_tool_permissions: toolPermissions }
      : withMcp;
  const agents = values.agents_and_groups;
  return agents !== undefined
    ? { ...withToolPermissions, agents: agents?.agents || [], agent_access_groups: agents?.accessGroups || [] }
    : withToolPermissions;
}

const metadataAdditions = (values: KeyUpdateFormValues): Record<string, unknown> => ({
  ...(Array.isArray(values.tags) && values.tags.length > 0 ? { tags: values.tags } : {}),
  ...((values.guardrails?.length ?? 0) > 0 ? { guardrails: values.guardrails } : {}),
  ...(Array.isArray(values.logging_settings) && values.logging_settings.length > 0
    ? { logging: values.logging_settings }
    : {}),
  ...(values.disabled_callbacks && values.disabled_callbacks.length > 0
    ? { litellm_disabled_callbacks: mapDisplayToInternalNames([...values.disabled_callbacks]) }
    : {}),
});

const TAGS_KEY: ReadonlySet<string> = new Set(["tags"]);

const parseMetadataBase = (
  metadata: KeyUpdateFormValues["metadata"],
): { readonly kind: "ok"; readonly base: object } | { readonly kind: "invalid"; readonly error: unknown } => {
  if (typeof metadata !== "string") {
    return { kind: "ok", base: metadata || {} };
  }
  if (!metadata) {
    return { kind: "ok", base: {} };
  }
  try {
    const parsed: unknown = JSON.parse(metadata);
    if (typeof parsed !== "object" || parsed === null) {
      return { kind: "invalid", error: new TypeError("metadata JSON is not an object") };
    }
    return { kind: "ok", base: parsed };
  } catch (error) {
    return { kind: "invalid", error };
  }
};

export function buildMetadata(
  values: KeyUpdateFormValues,
):
  | { readonly kind: "ok"; readonly metadata: Record<string, unknown> }
  | { readonly kind: "invalid"; readonly error: unknown } {
  const base = parseMetadataBase(values.metadata);
  if (base.kind === "invalid") {
    return base;
  }
  return { kind: "ok", metadata: { ...omitKeys(base.base, TAGS_KEY), ...metadataAdditions(values) } };
}

const mapBudgetDuration = (budgetDuration: KeyUpdateFormValues["budget_duration"]): Record<string, unknown> =>
  budgetDuration ? { budget_duration: BUDGET_DURATIONS.get(budgetDuration) } : {};

export function buildKeyUpdatePayload(
  values: KeyUpdateFormValues,
  currentKey: KeyResponse,
  canEditGuardrails: boolean,
): KeyUpdatePayloadResult {
  const kept: KeyUpdateFormValues = omitKeys(values, droppedFields(values, currentKey, canEditGuardrails));
  const objectPermission = buildObjectPermission(kept, currentKey);
  const metadata = buildMetadata(kept);
  if (metadata.kind === "invalid") {
    return { kind: "invalid_metadata_json", error: metadata.error };
  }
  return {
    kind: "ok",
    payload: {
      ...omitKeys(kept, new Set(FIELDS_MOVED_OUT_OF_TOP_LEVEL)),
      key: kept.token,
      ...(objectPermission !== undefined ? { object_permission: objectPermission } : {}),
      max_budget: emptyStringToNull(kept.max_budget),
      tpm_limit: emptyStringToNull(kept.tpm_limit),
      rpm_limit: emptyStringToNull(kept.rpm_limit),
      max_parallel_requests: emptyStringToNull(kept.max_parallel_requests),
      metadata: metadata.metadata,
      ...mapBudgetDuration(kept.budget_duration),
    },
  };
}
