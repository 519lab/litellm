import { mapDisplayToInternalNames } from "../../callback_info_helpers";
import { RouterSettingsAccordionValue } from "../../common_components/RouterSettingsAccordion";
import { BudgetWindowEntry } from "../../key_team_helpers/BudgetWindowsEditor";
import { TagRateLimitEntry, tagRowsToLimits } from "../../key_team_helpers/TagRateLimitEditor";
import { ExistingKey, KeyFormValues, KeyOwner, LoggingSetting } from "./types";

export type KeyCreatePayload = Readonly<Record<string, unknown>>;

export interface KeyCreateExtras {
  readonly keyOwner: KeyOwner;
  readonly userId: string | null;
  readonly agentId: string | null;
  readonly loggingSettings: readonly LoggingSetting[];
  readonly disabledCallbacks: readonly string[];
  readonly autoRotationEnabled: boolean;
  readonly rotationInterval: string;
  readonly modelAliases: Readonly<Record<string, string>>;
  readonly routerSettings: RouterSettingsAccordionValue | null;
  readonly budgetLimits: readonly BudgetWindowEntry[];
  readonly tagRateLimits: readonly TagRateLimitEntry[];
  readonly budgetFallbacks: Readonly<Record<string, string[]>>;
}

type Entries = Readonly<Record<string, unknown>>;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyArray = (value: unknown): value is readonly unknown[] => Array.isArray(value) && value.length > 0;

const hasKeys = (value: unknown): value is Record<string, unknown> =>
  isPlainObject(value) && Object.keys(value).length > 0;

const when = (condition: boolean, entries: Entries): Entries => (condition ? entries : {});

export const isDuplicateKeyAlias = (
  keys: readonly ExistingKey[] | null,
  alias: string,
  teamId: string | null,
): boolean => (keys ?? []).some((key) => key.team_id === teamId && key.key_alias === alias);

export const duplicateKeyAliasError = (alias: string, teamId: string | null): Error =>
  new Error(`Key alias ${alias} already exists for team with ID ${teamId}, please provide another key alias`);

const parseMetadata = (raw: unknown): unknown => {
  try {
    return JSON.parse(typeof raw === "string" && raw !== "" ? raw : "{}");
  } catch (error) {
    console.error("Error parsing metadata:", error);
    return {};
  }
};

const buildMetadata = (formValues: KeyFormValues, extras: KeyCreateExtras): unknown => {
  const parsed = parseMetadata(formValues.metadata);
  const additions: Entries = {
    ...when(extras.keyOwner === "service_account", { service_account_id: formValues.key_alias }),
    ...when(extras.loggingSettings.length > 0, {
      logging: extras.loggingSettings.filter((config) => config.callback_name),
    }),
    ...when(extras.disabledCallbacks.length > 0, {
      litellm_disabled_callbacks: mapDisplayToInternalNames([...extras.disabledCallbacks]),
    }),
  };
  if (Object.keys(additions).length === 0) {
    return parsed;
  }
  return { ...(isPlainObject(parsed) ? parsed : {}), ...additions };
};

const groupedPermissionEntries = (
  value: unknown,
  itemsField: string,
  itemsPermission: string,
  groupsPermission: string,
): Entries | null => {
  if (!isPlainObject(value)) {
    return null;
  }
  const items = value[itemsField];
  const groups = value.accessGroups;
  const entries: Entries = {
    ...when(isNonEmptyArray(items), { [itemsPermission]: items }),
    ...when(isNonEmptyArray(groups), { [groupsPermission]: groups }),
  };
  return Object.keys(entries).length > 0 ? entries : null;
};

const withPermission = (current: unknown, entries: Entries): Entries => ({
  ...(isPlainObject(current) ? current : {}),
  ...entries,
});

interface PermissionResult {
  readonly objectPermission: unknown;
  readonly consumedFields: ReadonlySet<string>;
}

const buildObjectPermission = (formValues: KeyFormValues): PermissionResult => {
  const vectorStores = formValues.allowed_vector_store_ids;
  const hasVectorStores = isNonEmptyArray(vectorStores);
  const mcpServers = groupedPermissionEntries(
    formValues.allowed_mcp_servers_and_groups,
    "servers",
    "mcp_servers",
    "mcp_access_groups",
  );
  const toolPermissions = formValues.mcp_tool_permissions;
  const mcpAccessGroups = formValues.allowed_mcp_access_groups;
  const hasMcpAccessGroups = isNonEmptyArray(mcpAccessGroups);
  const agents = groupedPermissionEntries(
    formValues.allowed_agents_and_groups,
    "agents",
    "agents",
    "agent_access_groups",
  );

  const afterVectorStores = hasVectorStores ? { vector_stores: vectorStores } : formValues.object_permission;
  const afterMcpServers = mcpServers ? withPermission(afterVectorStores, mcpServers) : afterVectorStores;
  const afterToolPermissions = hasKeys(toolPermissions)
    ? withPermission(afterMcpServers, { mcp_tool_permissions: toolPermissions })
    : afterMcpServers;
  const afterMcpAccessGroups = hasMcpAccessGroups
    ? withPermission(afterToolPermissions, { mcp_access_groups: mcpAccessGroups })
    : afterToolPermissions;
  const objectPermission = agents ? withPermission(afterMcpAccessGroups, agents) : afterMcpAccessGroups;

  const consumed: readonly (string | null)[] = [
    hasVectorStores ? "allowed_vector_store_ids" : null,
    mcpServers ? "allowed_mcp_servers_and_groups" : null,
    "mcp_tool_permissions",
    hasMcpAccessGroups ? "allowed_mcp_access_groups" : null,
    agents ? "allowed_agents_and_groups" : null,
  ];
  return {
    objectPermission,
    consumedFields: new Set(consumed.filter((field): field is string => field !== null)),
  };
};

const ownerFields = (extras: KeyCreateExtras): Entries => {
  if (extras.keyOwner === "you") {
    return { user_id: extras.userId };
  }
  if (extras.keyOwner === "agent") {
    return { agent_id: extras.agentId };
  }
  return {};
};

const normalizeDuration = (duration: unknown): unknown => {
  if (!duration) {
    return null;
  }
  return typeof duration === "string" && duration.trim() === "" ? null : duration;
};

const hasRouterSettingValues = (routerSettings: RouterSettingsAccordionValue | null): boolean =>
  routerSettings?.router_settings !== undefined &&
  Object.values(routerSettings.router_settings).some((value) => value !== null && value !== undefined && value !== "");

const completeBudgetWindows = (windows: readonly BudgetWindowEntry[]): readonly BudgetWindowEntry[] =>
  windows.filter((window) => window.budget_duration && window.max_budget !== null && window.max_budget !== undefined);

const limitAndRoutingFields = (extras: KeyCreateExtras): Entries => {
  const budgetWindows = completeBudgetWindows(extras.budgetLimits);
  const { tag_rpm_limit } = tagRowsToLimits([...extras.tagRateLimits]);
  return {
    ...when(Object.keys(extras.modelAliases).length > 0, { aliases: JSON.stringify(extras.modelAliases) }),
    ...when(hasRouterSettingValues(extras.routerSettings), {
      router_settings: extras.routerSettings?.router_settings,
    }),
    ...when(budgetWindows.length > 0, { budget_limits: budgetWindows }),
    ...when(Object.keys(tag_rpm_limit).length > 0, { tag_rpm_limit }),
    ...when(Object.keys(extras.budgetFallbacks).length > 0, { budget_fallbacks: extras.budgetFallbacks }),
  };
};

export const buildKeyCreatePayload = (formValues: KeyFormValues, extras: KeyCreateExtras): KeyCreatePayload => {
  const { objectPermission, consumedFields } = buildObjectPermission(formValues);
  const droppedFields = formValues.disable_global_guardrails
    ? consumedFields
    : new Set([...consumedFields, "disable_global_guardrails"]);
  const retained = Object.fromEntries(Object.entries(formValues).filter(([field]) => !droppedFields.has(field)));

  return {
    ...retained,
    ...ownerFields(extras),
    ...when(extras.autoRotationEnabled, { auto_rotate: true, rotation_interval: extras.rotationInterval }),
    duration: normalizeDuration(formValues.duration),
    metadata: JSON.stringify(buildMetadata(formValues, extras)),
    ...when(objectPermission !== formValues.object_permission, { object_permission: objectPermission }),
    ...limitAndRoutingFields(extras),
  };
};
