import { InfoCircleOutlined } from "@ant-design/icons";
import type { FormInstance } from "antd";
import { Form, Input, Tooltip } from "antd";
import React from "react";
import SchemaFormFields from "../../common_components/check_openapi_schema";
import KeyLifecycleSettings from "../../common_components/KeyLifecycleSettings";
import { proxyBaseUrl } from "../../networking";
import { SettingsCollapsible, SubsectionTitle } from "./formLayout";

const KEY_GENERATE_DOCS_PATH = "/#/key%20management/generate_key_fn_key_generate_post";

const ADVANCED_EXCLUDED_FIELDS = [
  "key_alias",
  "team_id",
  "organization_id",
  "models",
  "duration",
  "metadata",
  "tags",
  "guardrails",
  "max_budget",
  "budget_duration",
  "tpm_limit",
  "rpm_limit",
];

interface LifecycleAndAdvancedSettingsProps {
  readonly form: FormInstance;
  readonly autoRotationEnabled: boolean;
  readonly onAutoRotationChange: (enabled: boolean) => void;
  readonly rotationInterval: string;
  readonly onRotationIntervalChange: (interval: string) => void;
  readonly disableCustomApiKeys: boolean;
}

const AdvancedSettingsTitle = () => (
  <div className="flex items-center gap-2">
    <SubsectionTitle>Advanced Settings</SubsectionTitle>
    <Tooltip
      title={
        <span>
          Learn more about advanced settings in our{" "}
          <a
            href={proxyBaseUrl ? `${proxyBaseUrl}${KEY_GENERATE_DOCS_PATH}` : KEY_GENERATE_DOCS_PATH}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            documentation
          </a>
        </span>
      }
    >
      <InfoCircleOutlined className="cursor-help text-muted-foreground hover:text-foreground" />
    </Tooltip>
  </div>
);

const LifecycleAndAdvancedSettings = ({
  form,
  autoRotationEnabled,
  onAutoRotationChange,
  rotationInterval,
  onRotationIntervalChange,
  disableCustomApiKeys,
}: LifecycleAndAdvancedSettingsProps) => (
  <>
    <SettingsCollapsible
      title={<SubsectionTitle>Key Lifecycle</SubsectionTitle>}
      persistentContent={
        <Form.Item name="duration" hidden initialValue={null}>
          <Input />
        </Form.Item>
      }
    >
      <div className="mt-4">
        <KeyLifecycleSettings
          form={form}
          autoRotationEnabled={autoRotationEnabled}
          onAutoRotationChange={onAutoRotationChange}
          rotationInterval={rotationInterval}
          onRotationIntervalChange={onRotationIntervalChange}
          isCreateMode={true}
        />
      </div>
    </SettingsCollapsible>
    <SettingsCollapsible title={<AdvancedSettingsTitle />}>
      <SchemaFormFields
        schemaComponent="GenerateKeyRequest"
        form={form}
        excludedFields={[...ADVANCED_EXCLUDED_FIELDS, ...(disableCustomApiKeys ? ["key"] : [])]}
      />
    </SettingsCollapsible>
  </>
);

export default LifecycleAndAdvancedSettings;
