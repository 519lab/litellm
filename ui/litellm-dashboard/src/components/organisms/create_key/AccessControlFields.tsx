import type { FormInstance } from "antd";
import { Form, Input, Select, Switch } from "antd";
import React from "react";
import AccessGroupSelector from "../../common_components/AccessGroupSelector";
import PassThroughRoutesSelector from "../../common_components/PassThroughRoutesSelector";
import VectorStoreSelector from "../../vector_store_management/VectorStoreSelector";
import { FieldLabel } from "./formLayout";

const GUARDRAILS_DOCS = "https://docs.litellm.ai/docs/proxy/guardrails/quick_start";

interface TagOption {
  readonly value: string;
  readonly label: string;
}

interface AccessControlFieldsProps {
  readonly form: FormInstance;
  readonly accessToken: string;
  readonly premiumUser: boolean;
  readonly canEditGuardrails: boolean;
  readonly guardrailsList: readonly string[];
  readonly policiesList: readonly string[];
  readonly promptsList: readonly string[];
  readonly tagOptions: TagOption[];
  readonly selectedTeamId: string | null;
}

const toOptions = (names: readonly string[]) => names.map((name) => ({ value: name, label: name }));

const AccessControlFields = ({
  form,
  accessToken,
  premiumUser,
  canEditGuardrails,
  guardrailsList,
  policiesList,
  promptsList,
  tagOptions,
  selectedTeamId,
}: AccessControlFieldsProps) => (
  <>
    <Form.Item
      label={
        <FieldLabel
          label="Guardrails"
          tooltip="Apply safety guardrails to this key to filter content or enforce policies"
          docsHref={GUARDRAILS_DOCS}
        />
      }
      name="guardrails"
      className="mt-4"
      help={
        canEditGuardrails
          ? "Select existing guardrails or enter new ones"
          : "Premium feature - Upgrade to set guardrails by key"
      }
    >
      <Select
        mode="tags"
        style={{ width: "100%" }}
        disabled={!canEditGuardrails}
        placeholder={
          !canEditGuardrails ? "Premium feature - Upgrade to set guardrails by key" : "Select or enter guardrails"
        }
        options={toOptions(guardrailsList)}
      />
    </Form.Item>
    <Form.Item
      label={
        <FieldLabel
          label="Disable Global Guardrails"
          tooltip="When enabled, this key will bypass any guardrails configured to run on every request (global guardrails)"
          docsHref={GUARDRAILS_DOCS}
        />
      }
      name="disable_global_guardrails"
      className="mt-4"
      valuePropName="checked"
      help={
        canEditGuardrails
          ? "Bypass global guardrails for this key"
          : "Premium feature - Upgrade to disable global guardrails by key"
      }
    >
      <Switch disabled={!canEditGuardrails} checkedChildren="Yes" unCheckedChildren="No" />
    </Form.Item>
    <Form.Item
      label={
        <FieldLabel
          label="Policies"
          tooltip="Apply policies to this key to control guardrails and other settings"
          docsHref="https://docs.litellm.ai/docs/proxy/guardrails/guardrail_policies"
        />
      }
      name="policies"
      className="mt-4"
      help={
        premiumUser ? "Select existing policies or enter new ones" : "Premium feature - Upgrade to set policies by key"
      }
    >
      <Select
        mode="tags"
        style={{ width: "100%" }}
        disabled={!premiumUser}
        placeholder={!premiumUser ? "Premium feature - Upgrade to set policies by key" : "Select or enter policies"}
        options={toOptions(policiesList)}
      />
    </Form.Item>
    <Form.Item
      label={
        <FieldLabel
          label="Prompts"
          tooltip="Allow this key to use specific prompt templates"
          docsHref="https://docs.litellm.ai/docs/proxy/prompt_management"
        />
      }
      name="prompts"
      className="mt-4"
      help={
        premiumUser ? "Select existing prompts or enter new ones" : "Premium feature - Upgrade to set prompts by key"
      }
    >
      <Select
        mode="tags"
        style={{ width: "100%" }}
        disabled={!premiumUser}
        placeholder={!premiumUser ? "Premium feature - Upgrade to set prompts by key" : "Select or enter prompts"}
        options={toOptions(promptsList)}
      />
    </Form.Item>
    <Form.Item
      label={
        <FieldLabel
          label="Access Groups"
          tooltip="Assign access groups to this key. Access groups control which models, MCP servers, and agents this key can use"
        />
      }
      name="access_group_ids"
      className="mt-4"
      help="Select access groups to assign to this key"
    >
      <AccessGroupSelector placeholder="Select access groups (optional)" />
    </Form.Item>
    <Form.Item
      label={
        <FieldLabel
          label="Allowed Pass Through Routes"
          tooltip="Allow this key to use specific pass through routes"
          docsHref="https://docs.litellm.ai/docs/proxy/pass_through"
        />
      }
      name="allowed_passthrough_routes"
      className="mt-4"
      help={
        premiumUser
          ? "Select existing pass through routes or enter new ones"
          : "Premium feature - Upgrade to set pass through routes by key"
      }
    >
      <PassThroughRoutesSelector
        onChange={(values: string[]) => form.setFieldValue("allowed_passthrough_routes", values)}
        value={form.getFieldValue("allowed_passthrough_routes")}
        accessToken={accessToken}
        placeholder={
          !premiumUser
            ? "Premium feature - Upgrade to set pass through routes by key"
            : "Select or enter pass through routes"
        }
        disabled={!premiumUser}
        teamId={selectedTeamId}
      />
    </Form.Item>
    <Form.Item
      label={
        <FieldLabel
          label="Allowed Vector Stores"
          tooltip="Select which vector stores this key can access. If none selected, the key will have access to all available vector stores"
        />
      }
      name="allowed_vector_store_ids"
      className="mt-4"
      help="Select vector stores this key can access. Leave empty for access to all vector stores"
    >
      <VectorStoreSelector
        onChange={(values: string[]) => form.setFieldValue("allowed_vector_store_ids", values)}
        value={form.getFieldValue("allowed_vector_store_ids")}
        accessToken={accessToken}
        placeholder="Select vector stores (optional)"
      />
    </Form.Item>
    <Form.Item
      label={
        <FieldLabel
          label="Metadata"
          tooltip="JSON object with additional information about this key. Used for tracking or custom logic"
        />
      }
      name="metadata"
      className="mt-4"
    >
      <Input.TextArea rows={4} placeholder="Enter metadata as JSON" />
    </Form.Item>
    <Form.Item
      label={
        <FieldLabel
          label="Tags"
          tooltip="Tags for tracking spend and/or doing tag-based routing. Used for analytics and filtering"
        />
      }
      name="tags"
      className="mt-4"
      help={`Tags for tracking spend and/or doing tag-based routing.`}
    >
      <Select
        mode="tags"
        style={{ width: "100%" }}
        placeholder="Select or enter tags"
        tokenSeparators={[","]}
        options={tagOptions}
      />
    </Form.Item>
  </>
);

export default AccessControlFields;
