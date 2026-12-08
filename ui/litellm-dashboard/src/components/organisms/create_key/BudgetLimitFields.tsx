import type { FormInstance } from "antd";
import { Form, Switch } from "antd";
import React from "react";
import { formatNumberWithCommas } from "@/utils/dataUtils";
import BudgetDurationDropdown from "../../common_components/budget_duration_dropdown";
import RateLimitTypeFormItem from "../../common_components/RateLimitTypeFormItem";
import { BudgetFallbacksEditor } from "../../key_team_helpers/BudgetFallbacksEditor";
import { BudgetWindowEntry, BudgetWindowsEditor } from "../../key_team_helpers/BudgetWindowsEditor";
import { Team } from "../../key_team_helpers/key_list";
import { TagRateLimitEditor, TagRateLimitEntry } from "../../key_team_helpers/TagRateLimitEditor";
import NumericalInput from "../../shared/numerical_input";
import { FieldLabel } from "./formLayout";

interface BudgetLimitFieldsProps {
  readonly form: FormInstance;
  readonly team: Team | null;
  readonly modelsToPick: string[];
  readonly budgetLimits: BudgetWindowEntry[];
  readonly onBudgetLimitsChange: (limits: BudgetWindowEntry[]) => void;
  readonly budgetFallbacks: Record<string, string[]>;
  readonly onBudgetFallbacksChange: (fallbacks: Record<string, string[]>) => void;
  readonly budgetFallbacksKey: number;
  readonly tagRateLimits: TagRateLimitEntry[];
  readonly onTagRateLimitsChange: (limits: TagRateLimitEntry[]) => void;
}

const isSet = (limit: number | null | undefined): limit is number => limit !== null && limit !== undefined;

const exceeds = (value: number | null | undefined, limit: number | null | undefined): limit is number =>
  isSet(limit) && Boolean(value) && Number(value) > limit;

const BudgetLimitFields = ({
  form,
  team,
  modelsToPick,
  budgetLimits,
  onBudgetLimitsChange,
  budgetFallbacks,
  onBudgetFallbacksChange,
  budgetFallbacksKey,
  tagRateLimits,
  onTagRateLimitsChange,
}: BudgetLimitFieldsProps) => (
  <>
    <Form.Item
      className="mt-4"
      label={
        <FieldLabel
          label="Max Budget (USD)"
          tooltip="Maximum amount in USD this key can spend. When reached, the key will be blocked from making further requests"
        />
      }
      name="max_budget"
      help={`Budget cannot exceed team max budget: $${team?.max_budget ?? "unlimited"}`}
      rules={[
        {
          validator: async (_, value) => {
            if (team && exceeds(value, team.max_budget)) {
              throw new Error(`Budget cannot exceed team max budget: $${formatNumberWithCommas(team.max_budget, 4)}`);
            }
          },
        },
      ]}
    >
      <NumericalInput step={0.01} precision={2} width={200} />
    </Form.Item>
    <Form.Item
      className="mt-4"
      label={
        <FieldLabel
          label="Reset Budget"
          tooltip="How often the budget should reset. For example, setting 'daily' will reset the budget every 24 hours"
        />
      }
      name="budget_duration"
      help={`Team Reset Budget: ${team?.budget_duration ?? "None"}`}
    >
      <BudgetDurationDropdown onChange={(value) => form.setFieldValue("budget_duration", value)} />
    </Form.Item>
    <Form.Item
      className="mt-4"
      label={
        <FieldLabel
          label="Budget Windows"
          tooltip="Set multiple independent budget windows (e.g., hourly $10 AND monthly $200). Each window tracks spend separately and resets on its own schedule."
        />
      }
    >
      <BudgetWindowsEditor value={budgetLimits} onChange={onBudgetLimitsChange} />
    </Form.Item>
    <Form.Item
      className="mt-4"
      label={
        <FieldLabel
          label="Budget Fallbacks"
          tooltip="When a model exceeds its per-model budget (model_max_budget), requests automatically reroute to fallback models instead of failing. Configure per-model budgets in Advanced Settings."
        />
      }
    >
      <BudgetFallbacksEditor
        key={budgetFallbacksKey}
        value={budgetFallbacks}
        onChange={onBudgetFallbacksChange}
        availableModels={modelsToPick}
      />
    </Form.Item>
    <Form.Item
      className="mt-4"
      label={
        <FieldLabel
          label="Tokens per minute Limit (TPM)"
          tooltip="Maximum number of tokens this key can process per minute. Helps control usage and costs"
        />
      }
      name="tpm_limit"
      help={`TPM cannot exceed team TPM limit: ${team?.tpm_limit ?? "unlimited"}`}
      rules={[
        {
          validator: async (_, value) => {
            if (team && exceeds(value, team.tpm_limit)) {
              throw new Error(`TPM limit cannot exceed team TPM limit: ${team.tpm_limit}`);
            }
          },
        },
      ]}
    >
      <NumericalInput step={1} width={400} />
    </Form.Item>
    <RateLimitTypeFormItem
      type="tpm"
      name="tpm_limit_type"
      className="mt-4"
      initialValue={null}
      form={form}
      showDetailedDescriptions={true}
    />
    <Form.Item
      className="mt-4"
      label={
        <FieldLabel
          label="Requests per minute Limit (RPM)"
          tooltip="Maximum number of API requests this key can make per minute. Helps prevent abuse and manage load"
        />
      }
      name="rpm_limit"
      help={`RPM cannot exceed team RPM limit: ${team?.rpm_limit ?? "unlimited"}`}
      rules={[
        {
          validator: async (_, value) => {
            if (team && exceeds(value, team.rpm_limit)) {
              throw new Error(`RPM limit cannot exceed team RPM limit: ${team.rpm_limit}`);
            }
          },
        },
      ]}
    >
      <NumericalInput step={1} width={400} />
    </Form.Item>
    <RateLimitTypeFormItem
      type="rpm"
      name="rpm_limit_type"
      className="mt-4"
      initialValue={null}
      form={form}
      showDetailedDescriptions={true}
    />
    <Form.Item
      className="mt-4"
      label={
        <FieldLabel
          label="Per-Tag Rate Limits"
          tooltip="Scope rate limits to a request tag so each tag (e.g. a cell or group) gets its own RPM counter. Requests without a matching tag fall back to the key-level limit."
        />
      }
    >
      <TagRateLimitEditor value={tagRateLimits} onChange={onTagRateLimitsChange} />
    </Form.Item>
    <Form.Item
      className="mt-4"
      label={
        <FieldLabel
          label="Throttle on budget exceeded"
          tooltip="When this key exceeds its max budget, throttle its TPM/RPM to the globally configured percentage instead of blocking access entirely. Requires budget_exceeded_throttle_percentage in litellm_settings and a TPM/RPM limit on the key."
        />
      }
      name="throttle_on_budget_exceeded"
      valuePropName="checked"
    >
      <Switch checkedChildren="Yes" unCheckedChildren="No" />
    </Form.Item>
  </>
);

export default BudgetLimitFields;
