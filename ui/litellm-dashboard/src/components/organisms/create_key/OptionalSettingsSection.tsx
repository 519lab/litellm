import type { FormInstance } from "antd";
import React from "react";
import { Team } from "../../key_team_helpers/key_list";
import AccessControlFields from "./AccessControlFields";
import BudgetLimitFields from "./BudgetLimitFields";
import { SettingsCollapsible } from "./formLayout";
import LifecycleAndAdvancedSettings from "./LifecycleAndAdvancedSettings";
import LoggingSettingsPanel from "./LoggingSettingsPanel";
import RoutingSettings from "./RoutingSettings";
import ToolAccessSettings from "./ToolAccessSettings";
import { KeyExtras } from "./useKeyExtras";
import { KeyFormLookups } from "./useKeyFormLookups";

interface OptionalSettingsSectionProps {
  readonly form: FormInstance;
  readonly team: Team | null;
  readonly accessToken: string;
  readonly premiumUser: boolean;
  readonly canEditGuardrails: boolean;
  readonly disableCustomApiKeys: boolean;
  readonly tagOptions: { value: string; label: string }[];
  readonly modelsToPick: string[];
  readonly selectedTeamId: string | null;
  readonly lookups: KeyFormLookups;
  readonly extras: KeyExtras;
}

const OptionalSettingsSection = ({
  form,
  team,
  accessToken,
  premiumUser,
  canEditGuardrails,
  disableCustomApiKeys,
  tagOptions,
  modelsToPick,
  selectedTeamId,
  lookups,
  extras,
}: OptionalSettingsSectionProps) => (
  <div className="mb-8">
    <SettingsCollapsible
      title={<span className="font-display text-lg font-semibold tracking-tight">Optional Settings</span>}
    >
      <BudgetLimitFields
        form={form}
        team={team}
        modelsToPick={modelsToPick}
        budgetLimits={extras.budgetLimits}
        onBudgetLimitsChange={extras.setBudgetLimits}
        budgetFallbacks={extras.budgetFallbacks}
        onBudgetFallbacksChange={extras.setBudgetFallbacks}
        budgetFallbacksKey={extras.budgetFallbacksKey}
        tagRateLimits={extras.tagRateLimits}
        onTagRateLimitsChange={extras.setTagRateLimits}
      />
      <AccessControlFields
        form={form}
        accessToken={accessToken}
        premiumUser={premiumUser}
        canEditGuardrails={canEditGuardrails}
        guardrailsList={lookups.guardrailsList}
        policiesList={lookups.policiesList}
        promptsList={lookups.promptsList}
        tagOptions={tagOptions}
        selectedTeamId={selectedTeamId}
      />
      <ToolAccessSettings form={form} accessToken={accessToken} selectedTeamId={selectedTeamId} />
      <LoggingSettingsPanel
        premiumUser={premiumUser}
        loggingSettings={extras.loggingSettings}
        onLoggingSettingsChange={extras.setLoggingSettings}
        disabledCallbacks={extras.disabledCallbacks}
        onDisabledCallbacksChange={extras.setDisabledCallbacks}
      />
      <RoutingSettings
        accessToken={accessToken}
        userModels={lookups.userModels}
        routerSettings={extras.routerSettings}
        onRouterSettingsChange={extras.setRouterSettings}
        routerSettingsKey={extras.routerSettingsKey}
        modelAliases={extras.modelAliases}
        onModelAliasesChange={extras.setModelAliases}
      />
      <LifecycleAndAdvancedSettings
        form={form}
        autoRotationEnabled={extras.autoRotationEnabled}
        onAutoRotationChange={extras.setAutoRotationEnabled}
        rotationInterval={extras.rotationInterval}
        onRotationIntervalChange={extras.setRotationInterval}
        disableCustomApiKeys={disableCustomApiKeys}
      />
    </SettingsCollapsible>
  </div>
);

export default OptionalSettingsSection;
