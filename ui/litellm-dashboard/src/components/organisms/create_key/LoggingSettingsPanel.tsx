import { Tooltip } from "antd";
import React from "react";
import PremiumLoggingSettings from "../../common_components/PremiumLoggingSettings";
import { SettingsCollapsible, SubsectionTitle } from "./formLayout";
import { LoggingSetting } from "./types";

interface LoggingSettingsPanelProps {
  readonly premiumUser: boolean;
  readonly loggingSettings: LoggingSetting[];
  readonly onLoggingSettingsChange: (settings: LoggingSetting[]) => void;
  readonly disabledCallbacks: string[];
  readonly onDisabledCallbacksChange: (callbacks: string[]) => void;
}

const ENTERPRISE_URL = "https://www.litellm.ai/enterprise";

const LoggingSettingsPanel = ({
  premiumUser,
  loggingSettings,
  onLoggingSettingsChange,
  disabledCallbacks,
  onDisabledCallbacksChange,
}: LoggingSettingsPanelProps) => {
  const panel = (
    <SettingsCollapsible title={<SubsectionTitle>Logging Settings</SubsectionTitle>}>
      <div className="mt-4">
        <PremiumLoggingSettings
          value={loggingSettings}
          onChange={onLoggingSettingsChange}
          premiumUser={premiumUser}
          disabledCallbacks={disabledCallbacks}
          onDisabledCallbacksChange={onDisabledCallbacksChange}
        />
      </div>
    </SettingsCollapsible>
  );

  if (premiumUser) {
    return panel;
  }

  return (
    <Tooltip
      title={
        <span>
          Key-level logging settings is an enterprise feature, get in touch -
          <a href={ENTERPRISE_URL} target="_blank" rel="noopener noreferrer">
            {ENTERPRISE_URL}
          </a>
        </span>
      }
      placement="top"
    >
      <div className="relative">
        <div className="opacity-50">{panel}</div>
        <div className="absolute inset-0 cursor-not-allowed" />
      </div>
    </Tooltip>
  );
};

export default LoggingSettingsPanel;
