import { describe, expect, it } from "vitest";
import { formatLimits, formatPricePer1M, toModelRow, toModelRows, UNKNOWN_PROVIDER } from "./modelRow";

const raw = {
  model_name: "claude-haiku",
  provider: "anthropic",
  litellm_params: { model: "anthropic/claude-haiku-5-5", rpm: 500, tpm: "200000", litellm_credential_name: "prod" },
  model_info: {
    id: "m-1",
    input_cost_per_token: 0.0000008,
    output_cost_per_token: 0.000004,
    max_input_tokens: 200000,
    access_groups: ["fast"],
    team_id: "team-1",
    db_model: true,
    blocked: false,
    created_by: "admin",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-02T00:00:00Z",
  },
};

describe("toModelRow", () => {
  it("maps the API row to the table's row, with prices per million tokens and the server's provider", () => {
    const row = toModelRow(raw);
    expect(row).toMatchObject({
      id: "m-1",
      modelName: "claude-haiku",
      displayName: "claude-haiku",
      provider: "anthropic",
      litellmModel: "anthropic/claude-haiku-5-5",
      contextWindow: 200000,
      rpm: 500,
      tpm: 200000,
      accessGroups: ["fast"],
      teamId: "team-1",
      credentialName: "prod",
      isDbModel: true,
      blocked: false,
    });
    expect(row?.inputPer1M).toBeCloseTo(0.8);
    expect(row?.outputPer1M).toBeCloseTo(4);
  });

  it("shows a team model under its public name and keeps the routing name for lookups", () => {
    const row = toModelRow({
      ...raw,
      model_name: "model_name_team_uuid",
      model_info: { ...raw.model_info, team_public_model_name: "team-claude" },
    });
    expect(row?.displayName).toBe("team-claude");
    expect(row?.modelName).toBe("model_name_team_uuid");
  });

  it("falls back to unknown and empty values instead of inventing them", () => {
    const row = toModelRow({ model_name: "bare", litellm_params: {}, model_info: { id: "m-2" } });
    expect(row).toMatchObject({
      provider: UNKNOWN_PROVIDER,
      inputPer1M: null,
      outputPer1M: null,
      contextWindow: null,
      rpm: null,
      tpm: null,
      accessGroups: [],
      isDbModel: false,
      blocked: false,
    });
  });

  it("drops rows without an id and tolerates malformed fields", () => {
    expect(toModelRow({ model_name: "x", model_info: {} })).toBeNull();
    const rows = toModelRows([
      { model_name: "x", model_info: {} },
      { model_name: "y", litellm_params: "bad", model_info: { id: "y", max_input_tokens: "lots", blocked: "yes" } },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "y", contextWindow: null, blocked: false, litellmModel: null });
  });
});

describe("formatPricePer1M", () => {
  it("keeps sub-cent prices instead of rounding them to zero", () => {
    expect(formatPricePer1M(0.075)).toBe("$0.075");
    expect(formatPricePer1M(0.00012345)).toBe("$0.000123");
    expect(formatPricePer1M(3)).toBe("$3.00");
    expect(formatPricePer1M(0)).toBe("$0");
    expect(formatPricePer1M(null)).toBe("-");
  });
});

describe("formatLimits", () => {
  it("lists whichever limits are set", () => {
    expect(formatLimits({ tpm: 200000, rpm: 500 })).toBe("200K tpm · 500 rpm");
    expect(formatLimits({ tpm: null, rpm: 60 })).toBe("60 rpm");
    expect(formatLimits({ tpm: null, rpm: null })).toBe("none");
  });
});
