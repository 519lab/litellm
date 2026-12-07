import type { ProjectResponse } from "@/app/(dashboard)/hooks/projects/useProjects";
import { formatNumberWithCommas } from "@/utils/dataUtils";
import { Tag } from "antd";
import type { ReactNode } from "react";
import { mapInternalToDisplayNames } from "../../callback_info_helpers";
import AutoRotationView from "../../common_components/AutoRotationView";
import { extractLoggingSettings, formatMetadataForDisplay, stripTagsFromMetadata } from "../../key_info_utils";
import type { KeyResponse } from "../../key_team_helpers/key_list";
import LoggingSettingsView from "../../logging_settings_view";
import ObjectPermissionsView from "../../object_permissions_view";
import { formatKeyTimestamp } from "./keyInfoFormat";
import { ToneBadge } from "./ToneBadge";

export interface KeySettingsDetailsProps {
  readonly keyData: KeyResponse;
  readonly accessToken: string | null;
  readonly lastRegeneratedAt: Date | null;
  readonly enableProjectsUI: boolean;
  readonly projects: readonly ProjectResponse[] | undefined;
}

const CHIP_CLASS = "rounded-sm bg-muted px-2 py-1 text-xs";

function Field({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div>
      <p className="font-medium">{label}</p>
      {children}
    </div>
  );
}

function Chips({ items, spaced }: { readonly items: readonly string[]; readonly spaced: boolean }) {
  return items.map((item, index) => (
    <span key={index} className={spaced ? `mr-2 ${CHIP_CLASS}` : CHIP_CLASS}>
      {item}
    </span>
  ));
}

const nonEmptyList = (value: unknown): readonly string[] | null =>
  Array.isArray(value) && value.length > 0 ? value : null;

const formatLimit = (value: number | null | undefined) => (value !== null ? value : "Unlimited");

function projectLabel(projectId: string | null, projects: KeySettingsDetailsProps["projects"]): string {
  if (!projectId) {
    return "Not Set";
  }
  const project = projects?.find((p) => p.project_id === projectId);
  return project?.project_alias ? `${project.project_alias} (${projectId})` : projectId;
}

function BudgetFallbacksField({ fallbacks }: { readonly fallbacks: KeyResponse["budget_fallbacks"] }) {
  if (!fallbacks || Object.keys(fallbacks).length === 0) {
    return null;
  }
  return (
    <Field label="Budget Fallbacks">
      <div className="mt-1 space-y-1">
        {Object.entries(fallbacks).map(([model, modelFallbacks]) => (
          <div key={model} className="text-xs text-muted-foreground">
            <span className="font-medium">{model}</span>
            <span className="mx-1 text-muted-foreground">-&gt;</span>
            {modelFallbacks.join(", ")}
          </div>
        ))}
      </div>
    </Field>
  );
}

function AccessFields({ keyData }: { readonly keyData: KeyResponse }) {
  const tags = nonEmptyList(keyData.metadata?.tags);
  const prompts = nonEmptyList(keyData.metadata?.prompts);
  const routes = nonEmptyList(keyData.allowed_routes);
  const passthroughRoutes = nonEmptyList(keyData.metadata?.allowed_passthrough_routes);
  return (
    <>
      <Field label="Tags">
        <div className="mt-1 flex flex-wrap gap-2">{tags ? <Chips items={tags} spaced /> : "No tags specified"}</div>
      </Field>

      <Field label="Prompts">
        <p>{prompts ? <Chips items={prompts} spaced /> : "No prompts specified"}</p>
      </Field>

      <Field label="Allowed Routes">
        <div className="mt-1 flex flex-wrap gap-2">
          {routes ? <Chips items={routes} spaced={false} /> : <Tag color="green">All routes allowed</Tag>}
        </div>
      </Field>

      <Field label="Allowed Pass Through Routes">
        <p>{passthroughRoutes ? <Chips items={passthroughRoutes} spaced /> : "No pass through routes specified"}</p>
      </Field>

      <Field label="Disable Global Guardrails">
        <p>
          {keyData.metadata?.disable_global_guardrails === true ? (
            <ToneBadge tone="warn">Enabled - Global guardrails bypassed</ToneBadge>
          ) : (
            <ToneBadge tone="ok">Disabled - Global guardrails active</ToneBadge>
          )}
        </p>
      </Field>

      <Field label="Models">
        <div className="mt-1 flex flex-wrap gap-2">
          {keyData.models && keyData.models.length > 0 ? (
            <Chips items={keyData.models} spaced={false} />
          ) : (
            <p>No models specified</p>
          )}
        </div>
      </Field>
    </>
  );
}

const jsonOrUnlimited = (value: unknown) => (value ? JSON.stringify(value) : "Unlimited");

function RateLimitsField({ keyData }: { readonly keyData: KeyResponse }) {
  const metadata = keyData.metadata;
  const tagRpmLimit = metadata?.tag_rpm_limit;
  const hasTagRpmLimit = Boolean(tagRpmLimit) && Object.keys(Object(tagRpmLimit)).length > 0;
  return (
    <Field label="Rate Limits">
      <p>TPM: {formatLimit(keyData.tpm_limit)}</p>
      <p>RPM: {formatLimit(keyData.rpm_limit)}</p>
      <p>Max Parallel Requests: {formatLimit(keyData.max_parallel_requests)}</p>
      <p>Model TPM Limits: {jsonOrUnlimited(metadata?.model_tpm_limit)}</p>
      <p>Model RPM Limits: {jsonOrUnlimited(metadata?.model_rpm_limit)}</p>
      <p>Tag RPM Limits: {hasTagRpmLimit ? JSON.stringify(tagRpmLimit) : "Unlimited"}</p>
    </Field>
  );
}

function IdentityFields({
  keyData,
  lastRegeneratedAt,
  enableProjectsUI,
  projects,
}: Omit<KeySettingsDetailsProps, "accessToken">) {
  return (
    <>
      <Field label="Key ID">
        <p className="font-mono">{keyData.token_id || keyData.token}</p>
      </Field>

      <Field label="Key Alias">
        <p>{keyData.key_alias || "Not Set"}</p>
      </Field>

      <Field label="Secret Key">
        <p className="font-mono">{keyData.key_name}</p>
      </Field>

      <Field label="Team ID">
        <p>{keyData.team_id || "Not Set"}</p>
      </Field>

      {enableProjectsUI && (
        <Field label="Project">
          <p>{projectLabel(keyData.project_id, projects)}</p>
        </Field>
      )}

      <Field label="Organization">
        <p>{(keyData.organization_id ?? keyData.org_id) || "Not Set"}</p>
      </Field>

      <Field label="Created">
        <p>{formatKeyTimestamp(keyData.created_at)}</p>
      </Field>

      {lastRegeneratedAt && (
        <Field label="Last Regenerated">
          <div className="flex items-center gap-2">
            <p>{formatKeyTimestamp(lastRegeneratedAt)}</p>
            <ToneBadge tone="ok">Recent</ToneBadge>
          </div>
        </Field>
      )}

      <Field label="Expires">
        <p>{keyData.expires ? formatKeyTimestamp(keyData.expires) : "Never"}</p>
      </Field>
    </>
  );
}

export function KeySettingsDetails({ accessToken, ...identity }: KeySettingsDetailsProps) {
  const keyData = identity.keyData;
  return (
    <div className="space-y-4">
      <IdentityFields {...identity} />

      <AutoRotationView
        autoRotate={keyData.auto_rotate}
        rotationInterval={keyData.rotation_interval}
        lastRotationAt={keyData.last_rotation_at}
        keyRotationAt={keyData.key_rotation_at}
        nextRotationAt={keyData.next_rotation_at}
        variant="inline"
        className="border-t border-border pt-4"
      />

      <Field label="Spend">
        <p>${formatNumberWithCommas(keyData.spend, 4)} USD</p>
      </Field>

      <Field label="Budget">
        <p>{keyData.max_budget !== null ? `$${formatNumberWithCommas(keyData.max_budget, 2)}` : "Unlimited"}</p>
      </Field>

      <BudgetFallbacksField fallbacks={keyData.budget_fallbacks} />

      <AccessFields keyData={keyData} />

      <RateLimitsField keyData={keyData} />

      <Field label="Metadata">
        <pre className="mt-1 overflow-auto rounded-sm bg-muted p-2 text-xs">
          {formatMetadataForDisplay(stripTagsFromMetadata(keyData.metadata))}
        </pre>
      </Field>

      <ObjectPermissionsView
        objectPermission={keyData.object_permission}
        variant="inline"
        className="border-t border-border pt-4"
        accessToken={accessToken}
      />

      <LoggingSettingsView
        loggingConfigs={extractLoggingSettings(keyData.metadata)}
        disabledCallbacks={
          Array.isArray(keyData.metadata?.litellm_disabled_callbacks)
            ? mapInternalToDisplayNames(keyData.metadata.litellm_disabled_callbacks)
            : []
        }
        variant="inline"
        className="border-t border-border pt-4"
      />
    </div>
  );
}
