import { Card, CardContent } from "@/components/ui/card";
import { formatUsdAmount } from "@/lib/formatUsdAmount";
import type { ReactNode } from "react";
import { mapInternalToDisplayNames } from "../../callback_info_helpers";
import AutoRotationView from "../../common_components/AutoRotationView";
import { extractLoggingSettings } from "../../key_info_utils";
import type { KeyResponse, Team } from "../../key_team_helpers/key_list";
import LoggingSettingsView from "../../logging_settings_view";
import ObjectPermissionsView from "../../object_permissions_view";
import { ToneBadge } from "./ToneBadge";

export interface KeyOverviewTabProps {
  readonly keyData: KeyResponse;
  readonly parentTeam: Team | null | undefined;
  readonly accessToken: string | null;
  readonly policyGuardrails: Readonly<Record<string, readonly string[]>>;
  readonly loadingPolicies: boolean;
}

function OverviewCard({ children }: { readonly children: ReactNode }) {
  return (
    <Card>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const formatUsd = (value: number) => formatUsdAmount(value, 2);

export function budgetDisplay(keyData: KeyResponse, parentTeam: Team | null | undefined): string {
  if (keyData.max_budget !== null) {
    return formatUsd(keyData.max_budget);
  }
  if (parentTeam?.max_budget == null) {
    return "Unlimited";
  }
  const duration = parentTeam.budget_duration ? ` / ${parentTeam.budget_duration}` : "";
  return `${formatUsd(parentTeam.max_budget)} (Team: ${parentTeam.team_alias || parentTeam.team_id}${duration})`;
}

function GuardrailsCard({ metadata }: { readonly metadata: KeyResponse["metadata"] }) {
  const guardrails = metadata?.guardrails;
  return (
    <OverviewCard>
      <p className="mb-3 font-medium">Guardrails</p>
      {Array.isArray(guardrails) && guardrails.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {guardrails.map((guardrail: string, index: number) => (
            <ToneBadge key={index} tone="info">
              {guardrail}
            </ToneBadge>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground">No guardrails configured</p>
      )}
      {metadata?.disable_global_guardrails === true && (
        <div className="mt-3 border-t border-border pt-3">
          <ToneBadge tone="warn">Global Guardrails Disabled</ToneBadge>
        </div>
      )}
    </OverviewCard>
  );
}

interface PoliciesCardProps {
  readonly policies: unknown;
  readonly policyGuardrails: Readonly<Record<string, readonly string[]>>;
  readonly loadingPolicies: boolean;
}

function PoliciesCard({ policies, policyGuardrails, loadingPolicies }: PoliciesCardProps) {
  return (
    <OverviewCard>
      <p className="mb-3 font-medium">Policies</p>
      {Array.isArray(policies) && policies.length > 0 ? (
        <div className="space-y-4">
          {policies.map((policy: string, index: number) => {
            const resolved = loadingPolicies ? [] : policyGuardrails[policy] ?? [];
            return (
              <div key={index} className="space-y-2">
                <div className="flex items-center gap-2">
                  <ToneBadge tone="primary">{policy}</ToneBadge>
                  {loadingPolicies && <p className="text-xs text-muted-foreground">Loading guardrails...</p>}
                </div>
                {resolved.length > 0 && (
                  <div className="ml-4 border-l-2 border-border pl-3">
                    <p className="mb-1 text-xs text-muted-foreground">Resolved Guardrails:</p>
                    <div className="flex flex-wrap gap-1">
                      {resolved.map((guardrail: string, gIndex: number) => (
                        <ToneBadge key={gIndex} tone="info">
                          {guardrail}
                        </ToneBadge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-muted-foreground">No policies configured</p>
      )}
    </OverviewCard>
  );
}

export function KeyOverviewTab({
  keyData,
  parentTeam,
  accessToken,
  policyGuardrails,
  loadingPolicies,
}: KeyOverviewTabProps) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <OverviewCard>
        <p className="text-muted-foreground">Spend</p>
        <div className="mt-2">
          <p className="font-display text-lg font-medium">{formatUsdAmount(keyData.spend, 4)}</p>
          <p className="text-muted-foreground">of {budgetDisplay(keyData, parentTeam)}</p>
        </div>
      </OverviewCard>

      <OverviewCard>
        <p className="text-muted-foreground">Rate Limits</p>
        <div className="mt-2">
          <p>TPM: {keyData.tpm_limit !== null ? keyData.tpm_limit : "Unlimited"}</p>
          <p>RPM: {keyData.rpm_limit !== null ? keyData.rpm_limit : "Unlimited"}</p>
          {Boolean(keyData.metadata?.throttle_on_budget_exceeded) && <p>Throttle on budget exceeded: Yes</p>}
        </div>
      </OverviewCard>

      <OverviewCard>
        <p className="text-muted-foreground">Models</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {keyData.models && keyData.models.length > 0 ? (
            keyData.models.map((model, index) => (
              <ToneBadge key={index} tone="neutral">
                {model}
              </ToneBadge>
            ))
          ) : (
            <p>No models specified</p>
          )}
        </div>
      </OverviewCard>

      <OverviewCard>
        <ObjectPermissionsView
          objectPermission={keyData.object_permission}
          variant="inline"
          accessToken={accessToken}
        />
      </OverviewCard>

      <GuardrailsCard metadata={keyData.metadata} />

      <PoliciesCard
        policies={keyData.metadata?.policies}
        policyGuardrails={policyGuardrails}
        loadingPolicies={loadingPolicies}
      />

      <LoggingSettingsView
        loggingConfigs={extractLoggingSettings(keyData.metadata)}
        disabledCallbacks={
          Array.isArray(keyData.metadata?.litellm_disabled_callbacks)
            ? mapInternalToDisplayNames(keyData.metadata.litellm_disabled_callbacks)
            : []
        }
        variant="card"
      />

      <AutoRotationView
        autoRotate={keyData.auto_rotate}
        rotationInterval={keyData.rotation_interval}
        lastRotationAt={keyData.last_rotation_at}
        keyRotationAt={keyData.key_rotation_at}
        nextRotationAt={keyData.next_rotation_at}
        variant="card"
      />
    </div>
  );
}
