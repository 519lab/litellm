export type EndpointTabValue =
  | "all-models"
  | "add-model"
  | "llm-credentials"
  | "pass-through"
  | "health-status"
  | "model-retry-settings"
  | "model-group-alias"
  | "price-data-reload";

export interface EndpointTab {
  readonly value: EndpointTabValue;
  readonly label: string;
}

export interface TabAccess {
  readonly isAdmin: boolean;
  readonly isProxyAdmin: boolean;
  readonly isInternalUser: boolean;
  readonly isTeamAdmin: boolean;
  readonly disableModelAddForInternalUsers: boolean;
}

export const DEFAULT_TAB: EndpointTabValue = "all-models";

const ADMIN_TABS: readonly EndpointTab[] = [
  { value: "llm-credentials", label: "LLM Credentials" },
  { value: "pass-through", label: "Pass-Through Endpoints" },
  { value: "health-status", label: "Health Status" },
  { value: "model-retry-settings", label: "Model Retry Settings" },
  { value: "model-group-alias", label: "Model Group Alias" },
  { value: "price-data-reload", label: "Price Data Reload" },
];

export const canAddModel = (access: TabAccess): boolean =>
  access.isProxyAdmin || (access.isTeamAdmin && !(access.isInternalUser && access.disableModelAddForInternalUsers));

export const getVisibleTabs = (access: TabAccess): readonly EndpointTab[] => [
  { value: "all-models", label: access.isAdmin ? "All Models" : "Your Models" },
  ...(canAddModel(access) ? [{ value: "add-model" as const, label: "Add Model" }] : []),
  ...(access.isAdmin ? ADMIN_TABS : []),
];

export const resolveActiveTab = (selected: EndpointTabValue, visibleTabs: readonly EndpointTab[]): EndpointTabValue =>
  visibleTabs.some((tab) => tab.value === selected) ? selected : DEFAULT_TAB;
