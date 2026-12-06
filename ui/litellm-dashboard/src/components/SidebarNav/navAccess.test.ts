import { describe, expect, it } from "vitest";
import type { MenuItem } from "./navConfig";
import { type NavAccess, visibleItems } from "./navAccess";

const items: MenuItem[] = [
  { key: "logs", page: "logs", label: "Logs" },
  { key: "users", page: "users", label: "Users", roles: ["Admin"] },
  { key: "projects", page: "projects", label: "Projects" },
  {
    key: "agentic",
    page: "agentic",
    label: "Agentic",
    children: [
      { key: "agents", page: "agents", label: "Agents" },
      { key: "memory", page: "memory", label: "Memory" },
    ],
  },
  { key: "vector-stores", page: "vector-stores", label: "Vector Stores" },
];

const internal: NavAccess = { userRole: "Internal User", isAdmin: false, isOrgAdmin: false, isTeamAdmin: false };
const keys = (list: MenuItem[]): string[] => list.flatMap((i) => [i.key, ...(i.children ?? []).map((c) => c.key)]);

describe("visibleItems", () => {
  it("hides role-gated items unless the caller is an org admin for users", () => {
    expect(keys(visibleItems(items, internal))).not.toContain("users");
    expect(keys(visibleItems(items, { ...internal, isOrgAdmin: true }))).toContain("users");
  });

  it("shows projects only when the projects UI is enabled", () => {
    expect(keys(visibleItems(items, internal))).not.toContain("projects");
    expect(keys(visibleItems(items, { ...internal, enableProjectsUI: true }))).toContain("projects");
  });

  it("hides agents for internal users when disabled, unless team admins are allowed and the caller is one", () => {
    const disabled = { ...internal, disableAgentsForInternalUsers: true };
    expect(keys(visibleItems(items, disabled))).not.toContain("agents");
    expect(keys(visibleItems(items, { ...disabled, allowAgentsForTeamAdmins: true }))).not.toContain("agents");
    expect(keys(visibleItems(items, { ...disabled, allowAgentsForTeamAdmins: true, isTeamAdmin: true }))).toContain(
      "agents",
    );
    expect(keys(visibleItems(items, { ...disabled, isAdmin: true }))).toContain("agents");
  });

  it("applies the vector store switch the same way", () => {
    const disabled = { ...internal, disableVectorStoresForInternalUsers: true };
    expect(keys(visibleItems(items, disabled))).not.toContain("vector-stores");
    expect(
      keys(visibleItems(items, { ...disabled, allowVectorStoresForTeamAdmins: true, isTeamAdmin: true })),
    ).toContain("vector-stores");
  });

  it("limits internal users to the enabled page list, keeping a parent when one of its children is enabled", () => {
    const visible = keys(visibleItems(items, { ...internal, enabledPagesInternalUsers: ["memory"] }));
    expect(visible).toEqual(["agentic", "memory"]);
  });

  it("ignores the enabled page list for admins", () => {
    const admin = { ...internal, userRole: "Admin", isAdmin: true, enabledPagesInternalUsers: ["memory"] };
    const visible = keys(visibleItems(items, admin));
    expect(visible).toEqual(["logs", "users", "agentic", "agents", "memory", "vector-stores"]);
  });
});
