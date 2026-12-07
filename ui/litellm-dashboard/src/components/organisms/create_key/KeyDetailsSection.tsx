import type { FormInstance } from "antd";
import { Form, Input, Select, Typography } from "antd";
import React from "react";
import { getModelDisplayName, hasAllModelsSentinel } from "../../key_team_helpers/fetch_available_models_team_key";
import { Team } from "../../key_team_helpers/key_list";
import { FieldLabel, SectionTitle } from "./formLayout";
import { KeyOwner } from "./types";

const { Option } = Select;

const MODEL_RESTRICTED_KEY_TYPES = new Set(["management", "read_only"]);

const KEY_TYPE_OPTIONS = [
  {
    value: "llm_api",
    label: "AI APIs",
    description: "Can call only AI API routes (chat/completions, embeddings, etc.)",
  },
  {
    value: "management",
    label: "Management",
    description: "Can call only management routes (user/team/key management)",
  },
  {
    value: "default",
    label: "Full Access",
    description: "Can call all routes (AI APIs, Management, and read-only)",
  },
] as const;

interface KeyDetailsSectionProps {
  readonly form: FormInstance;
  readonly keyOwner: KeyOwner;
  readonly keyType: string;
  readonly onKeyTypeChange: (keyType: string) => void;
  readonly modelsToPick: readonly string[];
  readonly selectedModels: string[];
  readonly selectedTeam: Team | null;
  readonly selectedProjectId: string | null;
}

const KeyDetailsSection = ({
  form,
  keyOwner,
  keyType,
  onKeyTypeChange,
  modelsToPick,
  selectedModels,
  selectedTeam,
  selectedProjectId,
}: KeyDetailsSectionProps) => {
  const isPersonalKey = keyOwner === "you" || keyOwner === "another_user";
  const modelsDisabled = MODEL_RESTRICTED_KEY_TYPES.has(keyType);

  return (
    <div className="mb-8">
      <SectionTitle>Key Details</SectionTitle>
      <Form.Item
        label={
          <FieldLabel
            label={isPersonalKey ? "Key Name" : "Service Account ID"}
            tooltip={
              isPersonalKey ? "A descriptive name to identify this key" : "Unique identifier for this service account"
            }
          />
        }
        name="key_alias"
        rules={[
          {
            required: true,
            message: `Please input a ${keyOwner === "you" ? "key name" : "service account ID"}`,
          },
        ]}
        help="required"
      >
        <Input placeholder="" data-testid="base-input" />
      </Form.Item>

      <Form.Item
        label={
          <FieldLabel
            label="Models"
            tooltip="Select which models this key can access. Choose 'All Team Models' to grant access to all models available to the team. Leave empty to allow access to all models."
          />
        }
        name="models"
        rules={[]}
        help={
          modelsDisabled
            ? "Models field is disabled for this key type"
            : "optional - leave empty to allow access to all models"
        }
        className="mt-4"
      >
        <Select
          mode="multiple"
          placeholder="Select models"
          style={{ width: "100%" }}
          disabled={modelsDisabled}
          onChange={(values: string[]) => {
            if (values.includes("all-team-models")) {
              form.setFieldsValue({ models: ["all-team-models"] });
            } else if (values.includes("all-proxy-models")) {
              form.setFieldsValue({ models: ["all-proxy-models"] });
            }
          }}
        >
          {!selectedProjectId && selectedTeam && (
            <Option key="all-team-models" value="all-team-models">
              All Team Models
            </Option>
          )}
          {!selectedProjectId && !selectedTeam && (
            <Option key="all-proxy-models" value="all-proxy-models">
              All Proxy Models
            </Option>
          )}
          {modelsToPick.map((model) => (
            <Option key={model} value={model} disabled={hasAllModelsSentinel(selectedModels)}>
              {getModelDisplayName(model)}
            </Option>
          ))}
        </Select>
      </Form.Item>

      <Form.Item
        label={
          <FieldLabel
            label="Key Type"
            tooltip="Select the type of key to determine what routes and operations this key can access"
          />
        }
        name="key_type"
        initialValue="llm_api"
        className="mt-4"
      >
        <Select
          defaultValue="llm_api"
          placeholder="Select key type"
          style={{ width: "100%" }}
          optionLabelProp="label"
          onChange={(value: string) => {
            onKeyTypeChange(value);
            if (MODEL_RESTRICTED_KEY_TYPES.has(value)) {
              form.setFieldsValue({ models: [] });
            }
          }}
        >
          {KEY_TYPE_OPTIONS.map((option) => (
            <Option key={option.value} value={option.value} label={option.label}>
              <div style={{ padding: "4px 0" }}>
                <Typography.Text strong>{option.label}</Typography.Text>
                <Typography.Paragraph type="secondary" style={{ fontSize: 11, margin: "2px 0 0" }}>
                  {option.description}
                </Typography.Paragraph>
              </div>
            </Option>
          ))}
        </Select>
      </Form.Item>
    </div>
  );
};

export default KeyDetailsSection;
