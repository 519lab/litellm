import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildKeyCreatePayload,
  duplicateKeyAliasError,
  isDuplicateKeyAlias,
  KeyCreateExtras,
} from "./keyCreatePayload";

const baseExtras: KeyCreateExtras = {
  keyOwner: "service_account",
  userId: "user-1",
  agentId: null,
  loggingSettings: [],
  disabledCallbacks: [],
  autoRotationEnabled: false,
  rotationInterval: "30d",
  modelAliases: {},
  routerSettings: null,
  budgetLimits: [],
  tagRateLimits: [],
  budgetFallbacks: {},
};

const extras = (overrides: Partial<KeyCreateExtras>): KeyCreateExtras => ({ ...baseExtras, ...overrides });

const parsedMetadata = (payload: Readonly<Record<string, unknown>>): unknown => JSON.parse(String(payload.metadata));

describe("isDuplicateKeyAlias", () => {
  const keys = [
    { team_id: "team-a", key_alias: "prod" },
    { team_id: null, key_alias: "personal" },
  ];

  it("flags an alias already used within the same team", () => {
    expect(isDuplicateKeyAlias(keys, "prod", "team-a")).toBe(true);
    expect(isDuplicateKeyAlias(keys, "personal", null)).toBe(true);
  });

  it("allows the same alias in a different team", () => {
    expect(isDuplicateKeyAlias(keys, "prod", "team-b")).toBe(false);
    expect(isDuplicateKeyAlias(keys, "personal", "team-a")).toBe(false);
  });

  it("treats a missing key list as no duplicates", () => {
    expect(isDuplicateKeyAlias(null, "prod", "team-a")).toBe(false);
  });

  it("builds the user-facing error message", () => {
    expect(duplicateKeyAliasError("prod", "team-a").message).toBe(
      "Key alias prod already exists for team with ID team-a, please provide another key alias",
    );
  });
});

describe("buildKeyCreatePayload owner fields", () => {
  it("assigns the current user for keys owned by you, overriding any form value", () => {
    const payload = buildKeyCreatePayload({ user_id: "someone-else" }, extras({ keyOwner: "you" }));
    expect(payload.user_id).toBe("user-1");
    expect(payload).not.toHaveProperty("agent_id");
  });

  it("assigns the agent id for agent-owned keys", () => {
    const payload = buildKeyCreatePayload({}, extras({ keyOwner: "agent", agentId: "agent-7" }));
    expect(payload.agent_id).toBe("agent-7");
    expect(payload).not.toHaveProperty("user_id");
  });

  it("keeps the form's user id for another user", () => {
    const payload = buildKeyCreatePayload({ user_id: "u-2" }, extras({ keyOwner: "another_user" }));
    expect(payload.user_id).toBe("u-2");
  });
});

describe("buildKeyCreatePayload metadata", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stores the key alias as the service account id", () => {
    const payload = buildKeyCreatePayload({ key_alias: "svc", metadata: '{"team":"x"}' }, baseExtras);
    expect(parsedMetadata(payload)).toEqual({ team: "x", service_account_id: "svc" });
  });

  it("does not add a service account id for other owners", () => {
    const payload = buildKeyCreatePayload({ key_alias: "mine" }, extras({ keyOwner: "you" }));
    expect(payload.metadata).toBe("{}");
  });

  it("falls back to an empty object when the metadata is not valid JSON", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const payload = buildKeyCreatePayload({ metadata: "{not json" }, extras({ keyOwner: "you" }));
    expect(payload.metadata).toBe("{}");
  });

  it("keeps only logging entries that name a callback", () => {
    const payload = buildKeyCreatePayload(
      {},
      extras({ keyOwner: "you", loggingSettings: [{ callback_name: "langfuse" }, { callback_name: "" }, {}] }),
    );
    expect(parsedMetadata(payload)).toEqual({ logging: [{ callback_name: "langfuse" }] });
  });

  it("maps disabled callbacks from display names to internal names", () => {
    const payload = buildKeyCreatePayload({}, extras({ keyOwner: "you", disabledCallbacks: ["Langfuse"] }));
    expect(parsedMetadata(payload)).toEqual({ litellm_disabled_callbacks: ["langfuse"] });
  });
});

describe("buildKeyCreatePayload field normalization", () => {
  it("turns a blank or missing duration into null and keeps a real one", () => {
    expect(buildKeyCreatePayload({}, baseExtras).duration).toBeNull();
    expect(buildKeyCreatePayload({ duration: "   " }, baseExtras).duration).toBeNull();
    expect(buildKeyCreatePayload({ duration: "7d" }, baseExtras).duration).toBe("7d");
  });

  it("drops disable_global_guardrails unless it is enabled", () => {
    expect(buildKeyCreatePayload({ disable_global_guardrails: false }, baseExtras)).not.toHaveProperty(
      "disable_global_guardrails",
    );
    expect(buildKeyCreatePayload({ disable_global_guardrails: true }, baseExtras).disable_global_guardrails).toBe(true);
  });

  it("adds auto rotation fields only when rotation is enabled", () => {
    expect(buildKeyCreatePayload({}, baseExtras)).not.toHaveProperty("auto_rotate");
    const payload = buildKeyCreatePayload({}, extras({ autoRotationEnabled: true, rotationInterval: "90d" }));
    expect(payload.auto_rotate).toBe(true);
    expect(payload.rotation_interval).toBe("90d");
  });

  it("passes untouched form fields through", () => {
    const payload = buildKeyCreatePayload({ key_alias: "k", models: ["gpt-4"], tags: ["a"] }, baseExtras);
    expect(payload).toMatchObject({ key_alias: "k", models: ["gpt-4"], tags: ["a"] });
  });
});

describe("buildKeyCreatePayload object_permission", () => {
  it("moves non-empty vector stores into object_permission", () => {
    const payload = buildKeyCreatePayload({ allowed_vector_store_ids: ["vs-1"] }, baseExtras);
    expect(payload.object_permission).toEqual({ vector_stores: ["vs-1"] });
    expect(payload).not.toHaveProperty("allowed_vector_store_ids");
  });

  it("leaves an empty vector store list in place and adds no object_permission", () => {
    const payload = buildKeyCreatePayload({ allowed_vector_store_ids: [] }, baseExtras);
    expect(payload.allowed_vector_store_ids).toEqual([]);
    expect(payload).not.toHaveProperty("object_permission");
  });

  it("splits MCP servers and access groups into their permission fields", () => {
    const payload = buildKeyCreatePayload(
      { allowed_mcp_servers_and_groups: { servers: ["s1"], accessGroups: ["g1"] } },
      baseExtras,
    );
    expect(payload.object_permission).toEqual({ mcp_servers: ["s1"], mcp_access_groups: ["g1"] });
    expect(payload).not.toHaveProperty("allowed_mcp_servers_and_groups");
  });

  it("sends an empty MCP selection through unchanged", () => {
    const empty = { servers: [], accessGroups: [] };
    const payload = buildKeyCreatePayload({ allowed_mcp_servers_and_groups: empty }, baseExtras);
    expect(payload.allowed_mcp_servers_and_groups).toEqual(empty);
    expect(payload).not.toHaveProperty("object_permission");
  });

  it("only sets the MCP fields that have entries", () => {
    const payload = buildKeyCreatePayload(
      { allowed_mcp_servers_and_groups: { servers: [], accessGroups: ["g1"] } },
      baseExtras,
    );
    expect(payload.object_permission).toEqual({ mcp_access_groups: ["g1"] });
  });

  it("always removes mcp_tool_permissions and only keeps non-empty ones", () => {
    const empty = buildKeyCreatePayload({ mcp_tool_permissions: {} }, baseExtras);
    expect(empty).not.toHaveProperty("mcp_tool_permissions");
    expect(empty).not.toHaveProperty("object_permission");

    const payload = buildKeyCreatePayload({ mcp_tool_permissions: { s1: ["tool"] } }, baseExtras);
    expect(payload).not.toHaveProperty("mcp_tool_permissions");
    expect(payload.object_permission).toEqual({ mcp_tool_permissions: { s1: ["tool"] } });
  });

  it("lets allowed_mcp_access_groups override the groups picked with servers", () => {
    const payload = buildKeyCreatePayload(
      {
        allowed_mcp_servers_and_groups: { servers: ["s1"], accessGroups: ["from-selector"] },
        allowed_mcp_access_groups: ["explicit"],
      },
      baseExtras,
    );
    expect(payload.object_permission).toEqual({ mcp_servers: ["s1"], mcp_access_groups: ["explicit"] });
    expect(payload).not.toHaveProperty("allowed_mcp_access_groups");
  });

  it("splits agents and agent access groups", () => {
    const payload = buildKeyCreatePayload(
      { allowed_agents_and_groups: { agents: ["a1"], accessGroups: ["ag"] } },
      baseExtras,
    );
    expect(payload.object_permission).toEqual({ agents: ["a1"], agent_access_groups: ["ag"] });
    expect(payload).not.toHaveProperty("allowed_agents_and_groups");
  });

  it("sends an empty agent selection through unchanged", () => {
    const empty = { agents: [], accessGroups: [] };
    const payload = buildKeyCreatePayload({ allowed_agents_and_groups: empty }, baseExtras);
    expect(payload.allowed_agents_and_groups).toEqual(empty);
    expect(payload).not.toHaveProperty("object_permission");
  });

  it("replaces an existing object_permission with vector stores but merges later permissions", () => {
    const replaced = buildKeyCreatePayload(
      { object_permission: { legacy: true }, allowed_vector_store_ids: ["vs-1"] },
      baseExtras,
    );
    expect(replaced.object_permission).toEqual({ vector_stores: ["vs-1"] });

    const merged = buildKeyCreatePayload(
      { object_permission: { legacy: true }, allowed_agents_and_groups: { agents: ["a1"] } },
      baseExtras,
    );
    expect(merged.object_permission).toEqual({ legacy: true, agents: ["a1"] });
  });
});

describe("buildKeyCreatePayload routing and limits", () => {
  it("serializes model aliases only when some exist", () => {
    expect(buildKeyCreatePayload({}, baseExtras)).not.toHaveProperty("aliases");
    const payload = buildKeyCreatePayload({}, extras({ modelAliases: { fast: "gpt-4o-mini" } }));
    expect(payload.aliases).toBe('{"fast":"gpt-4o-mini"}');
  });

  it("includes router settings only when at least one value is set", () => {
    const blank = { router_settings: { routing_strategy: "", num_retries: null, timeout: undefined } };
    expect(buildKeyCreatePayload({}, extras({ routerSettings: blank }))).not.toHaveProperty("router_settings");

    const set = { router_settings: { routing_strategy: null, num_retries: 0 } };
    expect(buildKeyCreatePayload({}, extras({ routerSettings: set })).router_settings).toEqual(set.router_settings);
  });

  it("keeps only complete budget windows", () => {
    const payload = buildKeyCreatePayload(
      {},
      extras({
        budgetLimits: [
          { budget_duration: "1h", max_budget: 0 },
          { budget_duration: "", max_budget: 5 },
          { budget_duration: "30d", max_budget: null },
        ],
      }),
    );
    expect(payload.budget_limits).toEqual([{ budget_duration: "1h", max_budget: 0 }]);
    expect(
      buildKeyCreatePayload({}, extras({ budgetLimits: [{ budget_duration: "1h", max_budget: null }] })),
    ).not.toHaveProperty("budget_limits");
  });

  it("adds per-tag rpm limits only for configured rows", () => {
    expect(
      buildKeyCreatePayload({}, extras({ tagRateLimits: [{ id: "r1", tag: " ", rpm_limit: 5 }] })),
    ).not.toHaveProperty("tag_rpm_limit");
    const payload = buildKeyCreatePayload({}, extras({ tagRateLimits: [{ id: "r1", tag: "cell-a", rpm_limit: 5 }] }));
    expect(payload.tag_rpm_limit).toEqual({ "cell-a": 5 });
  });

  it("adds budget fallbacks only when some exist", () => {
    expect(buildKeyCreatePayload({}, baseExtras)).not.toHaveProperty("budget_fallbacks");
    const payload = buildKeyCreatePayload({}, extras({ budgetFallbacks: { "gpt-4": ["gpt-4o-mini"] } }));
    expect(payload.budget_fallbacks).toEqual({ "gpt-4": ["gpt-4o-mini"] });
  });
});
