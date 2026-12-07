import React from "react";
import ModelAliasManager from "../../common_components/ModelAliasManager";
import RouterSettingsAccordion, { RouterSettingsAccordionValue } from "../../common_components/RouterSettingsAccordion";
import { SettingsCollapsible, SubsectionTitle } from "./formLayout";

interface RoutingSettingsProps {
  readonly accessToken: string;
  readonly userModels: readonly string[];
  readonly routerSettings: RouterSettingsAccordionValue | null;
  readonly onRouterSettingsChange: (settings: RouterSettingsAccordionValue) => void;
  readonly routerSettingsKey: number;
  readonly modelAliases: Record<string, string>;
  readonly onModelAliasesChange: (aliases: Record<string, string>) => void;
}

const RoutingSettings = ({
  accessToken,
  userModels,
  routerSettings,
  onRouterSettingsChange,
  routerSettingsKey,
  modelAliases,
  onModelAliasesChange,
}: RoutingSettingsProps) => (
  <>
    <SettingsCollapsible
      key={`router-settings-accordion-${routerSettingsKey}`}
      title={<SubsectionTitle>Router Settings</SubsectionTitle>}
    >
      <div className="mt-4 w-full">
        <RouterSettingsAccordion
          key={routerSettingsKey}
          accessToken={accessToken || ""}
          value={routerSettings || undefined}
          onChange={onRouterSettingsChange}
          modelData={userModels.length > 0 ? { data: userModels.map((model) => ({ model_name: model })) } : undefined}
        />
      </div>
    </SettingsCollapsible>

    <SettingsCollapsible title={<SubsectionTitle>Model Aliases</SubsectionTitle>}>
      <div className="mt-4">
        <p className="mb-4 text-sm text-muted-foreground">
          Create custom aliases for models that can be used in API calls. This allows you to create shortcuts for
          specific models.
        </p>
        <ModelAliasManager
          accessToken={accessToken}
          initialModelAliases={modelAliases}
          onAliasUpdate={onModelAliasesChange}
          showExampleConfig={false}
        />
      </div>
    </SettingsCollapsible>
  </>
);

export default RoutingSettings;
