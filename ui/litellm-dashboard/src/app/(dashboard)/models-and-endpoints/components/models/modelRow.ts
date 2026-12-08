import { z } from "zod";

export const UNKNOWN_PROVIDER = "unknown";
const TOKENS_PER_PRICE_UNIT = 1_000_000;

const numberish = z.preprocess(
  (value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : value),
  z.number().finite(),
);
const optionalNumber = numberish.nullish().catch(null);
const optionalString = z.string().nullish().catch(null);

const rawModelSchema = z.object({
  model_name: z.string().catch(""),
  provider: optionalString,
  litellm_params: z
    .object({
      model: optionalString,
      rpm: optionalNumber,
      tpm: optionalNumber,
      litellm_credential_name: optionalString,
    })
    .catch({}),
  model_info: z
    .object({
      id: z.string(),
      team_public_model_name: optionalString,
      input_cost_per_token: optionalNumber,
      output_cost_per_token: optionalNumber,
      max_input_tokens: optionalNumber,
      access_groups: z.array(z.string()).nullish().catch(null),
      team_id: optionalString,
      db_model: z.boolean().nullish().catch(null),
      blocked: z.boolean().nullish().catch(null),
      created_by: optionalString,
      created_at: optionalString,
      updated_at: optionalString,
    })
    .passthrough(),
});

export type RawModel = z.input<typeof rawModelSchema>;

export interface ModelRow {
  readonly id: string;
  readonly modelName: string;
  readonly displayName: string;
  readonly provider: string;
  readonly litellmModel: string | null;
  readonly inputPer1M: number | null;
  readonly outputPer1M: number | null;
  readonly contextWindow: number | null;
  readonly rpm: number | null;
  readonly tpm: number | null;
  readonly accessGroups: readonly string[];
  readonly teamId: string | null;
  readonly credentialName: string | null;
  readonly isDbModel: boolean;
  readonly blocked: boolean;
  readonly createdBy: string | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

const perMillion = (perToken: number | null | undefined): number | null =>
  perToken == null ? null : perToken * TOKENS_PER_PRICE_UNIT;

export const toModelRow = (raw: unknown): ModelRow | null => {
  const parsed = rawModelSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { model_name, provider, litellm_params: params, model_info: info } = parsed.data;
  return {
    id: info.id,
    modelName: model_name,
    displayName: info.team_public_model_name || model_name || "-",
    provider: provider || UNKNOWN_PROVIDER,
    litellmModel: params.model ?? null,
    inputPer1M: perMillion(info.input_cost_per_token),
    outputPer1M: perMillion(info.output_cost_per_token),
    contextWindow: info.max_input_tokens ?? null,
    rpm: params.rpm ?? null,
    tpm: params.tpm ?? null,
    accessGroups: info.access_groups ?? [],
    teamId: info.team_id ?? null,
    credentialName: params.litellm_credential_name ?? null,
    isDbModel: info.db_model === true,
    blocked: info.blocked === true,
    createdBy: info.created_by ?? null,
    createdAt: info.created_at ?? null,
    updatedAt: info.updated_at ?? null,
  };
};

export const toModelRows = (raw: readonly unknown[]): ModelRow[] =>
  raw.map(toModelRow).filter((row): row is ModelRow => row !== null);

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export const formatCompact = (value: number): string => compact.format(value);

export const formatPricePer1M = (value: number | null): string => {
  if (value == null) return "-";
  if (value === 0) return "$0";
  if (value >= 1) return `$${value.toFixed(2)}`;
  return `$${Number(value.toPrecision(3))}`;
};

export const formatLimits = (row: Pick<ModelRow, "rpm" | "tpm">): string => {
  const parts = [
    row.tpm == null ? null : `${formatCompact(row.tpm)} tpm`,
    row.rpm == null ? null : `${formatCompact(row.rpm)} rpm`,
  ].filter((part): part is string => part !== null);
  return parts.length === 0 ? "none" : parts.join(" · ");
};
