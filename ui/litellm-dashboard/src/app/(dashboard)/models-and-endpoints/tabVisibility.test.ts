import { describe, expect, it } from "vitest";
import { getVisibleTabs, resolveActiveTab, type TabAccess } from "./tabVisibility";

const ADMIN_TAB_VALUES = [
  "llm-credentials",
  "pass-through",
  "health-status",
  "model-retry-settings",
  "model-group-alias",
  "price-data-reload",
];

const access = (overrides: Partial<TabAccess>): TabAccess => ({
  isAdmin: false,
  isProxyAdmin: false,
  isInternalUser: false,
  isTeamAdmin: false,
  disableModelAddForInternalUsers: false,
  ...overrides,
});

const values = (a: TabAccess) => getVisibleTabs(a).map((tab) => tab.value);

describe("getVisibleTabs", () => {
  it("shows every tab to a proxy admin, even with model add disabled for internal users", () => {
    const tabs = getVisibleTabs(access({ isAdmin: true, isProxyAdmin: true, disableModelAddForInternalUsers: true }));
    expect(tabs.map((tab) => tab.value)).toEqual(["all-models", "add-model", ...ADMIN_TAB_VALUES]);
    expect(tabs[0].label).toBe("All Models");
    expect(tabs.map((tab) => tab.label)).toEqual([
      "All Models",
      "Add Model",
      "LLM Credentials",
      "Pass-Through Endpoints",
      "Health Status",
      "Model Retry Settings",
      "Model Group Alias",
      "Price Data Reload",
    ]);
  });

  it("shows admin tabs but not Add Model to an admin viewer who is not a team admin", () => {
    expect(values(access({ isAdmin: true }))).toEqual(["all-models", ...ADMIN_TAB_VALUES]);
  });

  it("shows Add Model to an admin viewer who is a team admin", () => {
    expect(values(access({ isAdmin: true, isTeamAdmin: true }))).toEqual([
      "all-models",
      "add-model",
      ...ADMIN_TAB_VALUES,
    ]);
  });

  it("shows Your Models and Add Model to an internal team admin when model add is allowed", () => {
    const tabs = getVisibleTabs(access({ isInternalUser: true, isTeamAdmin: true }));
    expect(tabs).toEqual([
      { value: "all-models", label: "Your Models" },
      { value: "add-model", label: "Add Model" },
    ]);
  });

  it("hides Add Model from an internal team admin when model add is disabled for internal users", () => {
    expect(values(access({ isInternalUser: true, isTeamAdmin: true, disableModelAddForInternalUsers: true }))).toEqual([
      "all-models",
    ]);
  });

  it("keeps Add Model for a non-internal team admin even when model add is disabled for internal users", () => {
    expect(values(access({ isTeamAdmin: true, disableModelAddForInternalUsers: true }))).toEqual([
      "all-models",
      "add-model",
    ]);
  });

  it("shows only Your Models to an internal user who is not a team admin", () => {
    expect(values(access({ isInternalUser: true }))).toEqual(["all-models"]);
  });
});

describe("resolveActiveTab", () => {
  it("keeps the selected tab while it is visible", () => {
    const tabs = getVisibleTabs(access({ isAdmin: true, isProxyAdmin: true }));
    expect(resolveActiveTab("health-status", tabs)).toBe("health-status");
  });

  it("falls back to all models when the selected tab is no longer visible", () => {
    const tabs = getVisibleTabs(
      access({ isInternalUser: true, isTeamAdmin: true, disableModelAddForInternalUsers: true }),
    );
    expect(resolveActiveTab("add-model", tabs)).toBe("all-models");
  });
});
