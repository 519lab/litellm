import { describe, expect, it } from "vitest";
import type { KeyResponse } from "../../key_team_helpers/key_list";
import { buildKeyUpdatePayload, type KeyUpdateFormValues, type KeyUpdatePayload } from "./keyUpdatePayload";

const storedKey = (overrides: Partial<KeyResponse> = {}): KeyResponse =>
  ({
    token: "tok",
    metadata: {},
    object_permission: { object_permission_id: "op-1", mcp_servers: ["stored-server"], vector_stores: ["vs-1"] },
    ...overrides,
  }) as KeyResponse;

const build = (
  values: KeyUpdateFormValues,
  key: KeyResponse = storedKey(),
  canEditGuardrails = true,
): KeyUpdatePayload => {
  const result = buildKeyUpdatePayload(values, key, canEditGuardrails);
  if (result.kind !== "ok") {
    throw new Error(`expected ok, got ${result.kind}`);
  }
  return result.payload;
};

describe("buildKeyUpdatePayload", () => {
  it("sends the token as key and keeps unrelated fields untouched", () => {
    const payload = build({ token: "tok", key_alias: "alias", models: ["gpt"] });

    const expected = { token: "tok", key: "tok", key_alias: "alias", models: ["gpt"] };
    expect(payload).toMatchObject(expected);
  });

  it("does not mutate the submitted form values", () => {
    const values = { token: "tok", tags: ["a"], vector_stores: ["vs"], metadata: '{"x":1}', max_budget: "" };
    const snapshot = structuredClone(values);

    build(values);

    expect(values).toEqual(snapshot);
  });

  it("strips guardrails and prompts, including metadata.guardrails, when the user cannot edit guardrails", () => {
    const values = { token: "tok", guardrails: ["g1"], prompts: ["p1"], metadata: {} };

    const denied = build(values, storedKey(), false);
    const allowed = build(values, storedKey(), true);

    expect(denied).not.toHaveProperty("guardrails");
    expect(denied).not.toHaveProperty("prompts");
    expect(denied.metadata).toEqual({});
    expect(allowed).toMatchObject({ guardrails: ["g1"], prompts: ["p1"], metadata: { guardrails: ["g1"] } });
  });

  it("drops empty premium fields only when they were also empty on the stored key", () => {
    const values = { token: "tok", policies: [], prompts: [], allowed_passthrough_routes: "  " };

    const neverSet = build(values);
    const previouslyInMetadata = build(values, storedKey({ metadata: { policies: ["p"] } }));
    const previouslyTopLevel = build(values, { ...storedKey(), prompts: ["old"] } as KeyResponse);

    expect(neverSet).not.toHaveProperty("policies");
    expect(neverSet).not.toHaveProperty("prompts");
    expect(neverSet).not.toHaveProperty("allowed_passthrough_routes");
    expect(previouslyInMetadata.policies).toEqual([]);
    expect(previouslyTopLevel.prompts).toEqual([]);
  });

  it("sends disable_global_guardrails only when it differs from the stored value", () => {
    const enabledKey = storedKey({ metadata: { disable_global_guardrails: true } });

    expect(build({ token: "tok", disable_global_guardrails: false })).not.toHaveProperty("disable_global_guardrails");
    expect(build({ token: "tok", disable_global_guardrails: true }, enabledKey)).not.toHaveProperty(
      "disable_global_guardrails",
    );
    expect(build({ token: "tok", disable_global_guardrails: true }).disable_global_guardrails).toBe(true);
    expect(build({ token: "tok", disable_global_guardrails: false }, enabledKey).disable_global_guardrails).toBe(false);
  });

  it("maps empty-string limits to null and leaves real values alone", () => {
    const limits = { token: "tok", max_budget: "", tpm_limit: "", rpm_limit: 7, max_parallel_requests: "3" };
    const expected = { max_budget: null, tpm_limit: null, rpm_limit: 7, max_parallel_requests: "3" };

    expect(build(limits)).toMatchObject(expected);
  });

  it("parses metadata JSON, replaces its tags with the tags field and folds in logging and disabled callbacks", () => {
    const values = {
      token: "tok",
      metadata: '{"team":"core","tags":["from-json"]}',
      tags: ["from-field"],
      logging_settings: [{ callback_name: "langfuse" }],
      disabled_callbacks: ["Langfuse"],
    };
    const expectedMetadata = {
      team: "core",
      tags: ["from-field"],
      logging: [{ callback_name: "langfuse" }],
      litellm_disabled_callbacks: ["langfuse"],
    };

    const payload = build(values);

    expect(payload.metadata).toEqual(expectedMetadata);
    expect(payload).not.toHaveProperty("tags");
    expect(payload).not.toHaveProperty("logging_settings");
    expect(payload.disabled_callbacks).toEqual(["Langfuse"]);
  });

  it("drops tags from an object metadata value when the tags field is empty", () => {
    const payload = build({ token: "tok", metadata: { tags: ["stale"], team: "core" }, tags: [] });

    expect(payload.metadata).toEqual({ team: "core" });
  });

  it.each(["{not json", "null", "42", '"text"'])("rejects metadata %s as invalid JSON", (metadata) => {
    const result = buildKeyUpdatePayload({ token: "tok", metadata }, storedKey(), true);

    expect(result.kind).toBe("invalid_metadata_json");
  });

  it("moves MCP and agent selections into object_permission on top of the stored permission", () => {
    const values = {
      token: "tok",
      mcp_servers_and_groups: { servers: ["s1"], accessGroups: ["g1"] },
      mcp_tool_permissions: { s1: ["tool"] },
      agents_and_groups: { agents: ["a1"], accessGroups: null },
    };
    const expectedPermission = {
      object_permission_id: "op-1",
      vector_stores: ["vs-1"],
      mcp_servers: ["s1"],
      mcp_access_groups: ["g1"],
      mcp_toolsets: [],
      mcp_tool_permissions: { s1: ["tool"] },
      agents: ["a1"],
      agent_access_groups: [],
    };

    const payload = build(values);

    expect(payload.object_permission).toEqual(expectedPermission);
    for (const field of ["mcp_servers_and_groups", "mcp_tool_permissions", "agents_and_groups"]) {
      expect(payload).not.toHaveProperty(field);
    }
  });

  it("keeps the edited vector stores when the MCP selection is submitted with them, as the edit form always does", () => {
    const payload = build({
      token: "tok",
      vector_stores: ["vs-new"],
      mcp_servers_and_groups: { servers: ["s1"], accessGroups: [], toolsets: [] },
    });

    expect(payload.object_permission).toMatchObject({ vector_stores: ["vs-new"], mcp_servers: ["s1"] });
  });

  it("moves vector stores into object_permission when no MCP selection is submitted", () => {
    const payload = build({ token: "tok", vector_stores: ["vs-2"] });

    expect(payload.object_permission).toEqual({
      object_permission_id: "op-1",
      mcp_servers: ["stored-server"],
      vector_stores: ["vs-2"],
    });
    expect(payload).not.toHaveProperty("vector_stores");
  });

  it("omits empty MCP tool permissions and leaves a submitted object_permission alone when nothing else changed", () => {
    const payload = build({ token: "tok", mcp_tool_permissions: {}, object_permission: { keep: true } });

    expect(payload.object_permission).toEqual({ keep: true });
  });

  it.each([
    ["daily", "24h"],
    ["weekly", "7d"],
    ["monthly", "30d"],
  ])("converts budget_duration %s to %s", (input, expected) => {
    expect(build({ token: "tok", budget_duration: input }).budget_duration).toBe(expected);
  });
});
