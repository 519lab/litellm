import { Form } from "antd";
import { useEffect, useState } from "react";
import { useOrganizations } from "@/app/(dashboard)/hooks/organizations/useOrganizations";
import { useProjects } from "@/app/(dashboard)/hooks/projects/useProjects";
import { useTags } from "@/app/(dashboard)/hooks/tags/useTags";
import { useUISettings } from "@/app/(dashboard)/hooks/uiSettings/useUISettings";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { rolesWithWriteAccess } from "../../../utils/roles";
import { Team } from "../../key_team_helpers/key_list";
import { resolvePrefillOwner } from "./prefill";
import { CreatedKeyResponse, KeySubmitOptions, useKeySubmit } from "./useKeySubmit";
import { useKeyExtras } from "./useKeyExtras";
import { useKeyFormLookups } from "./useKeyFormLookups";
import { KeyScopeOptions, useKeyScope } from "./useKeyScope";
import { useUserSearch } from "./useUserSearch";
import { CreateKeyPrefillData, ExistingKey, KeyOwner } from "./types";

export interface CreateKeyOptions {
  readonly team: Team | null;
  readonly teams: Team[] | null;
  readonly existingKeys: readonly ExistingKey[] | null;
  readonly addKey: (response: CreatedKeyResponse) => void;
  readonly autoOpenCreate?: boolean;
  readonly prefillData?: CreateKeyPrefillData;
}

export const useCreateKey = ({ team, teams, existingKeys, addKey, autoOpenCreate, prefillData }: CreateKeyOptions) => {
  const { accessToken, userId: userID, userRole, premiumUser } = useAuthorized();
  const canEditGuardrails = Boolean(premiumUser || (userRole != null && rolesWithWriteAccess.includes(userRole)));
  const organizationsQuery = useOrganizations();
  const projectsQuery = useProjects();
  const { data: uiSettingsData } = useUISettings();
  const { data: tagsData } = useTags();
  const [form] = Form.useForm();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [keyOwner, setKeyOwner] = useState<KeyOwner>("you");
  const [keyType, setKeyType] = useState<string>("llm_api");
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [hasPrefilled, setHasPrefilled] = useState(false);
  const [isCreateUserModalVisible, setIsCreateUserModalVisible] = useState(false);
  const selectedModels: string[] = Form.useWatch("models", form) ?? [];

  const lookups = useKeyFormLookups(accessToken, userID, userRole);
  const userSearch = useUserSearch(accessToken);
  const extras = useKeyExtras();
  const scopeOptions: KeyScopeOptions = {
    form,
    team,
    teams,
    projects: projectsQuery.data,
    accessToken,
    userID,
    userRole,
  };
  const scope = useKeyScope(scopeOptions);

  const canWrite = Boolean(userRole && rolesWithWriteAccess.includes(userRole));
  const shouldAutoOpen = Boolean(autoOpenCreate && !hasPrefilled && teams) && canWrite;

  useEffect(() => {
    if (!shouldAutoOpen) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link auto open runs once after teams and role are known; moved unchanged from create_key_button.tsx
    setIsModalVisible(true);
    setHasPrefilled(true);
    if (!prefillData) {
      return;
    }
    if (prefillData.owned_by) {
      setKeyOwner(resolvePrefillOwner(prefillData.owned_by, userRole));
    }
    if (prefillData.team_id) {
      const selectedTeam = teams?.find((t) => t.team_id === prefillData.team_id) || null;
      if (selectedTeam) {
        scope.setSelectedCreateKeyTeam(selectedTeam);
        form.setFieldsValue({ team_id: prefillData.team_id });
      }
    }
    if (prefillData.key_alias) {
      form.setFieldsValue({ key_alias: prefillData.key_alias });
    }
    if (prefillData.models && prefillData.models.length > 0) {
      scope.setPendingPrefillModels(prefillData.models);
    }
    if (prefillData.key_type) {
      setKeyType(prefillData.key_type);
      form.setFieldsValue({ key_type: prefillData.key_type });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scope setters are stable state setters; the dependency list matches create_key_button.tsx
  }, [autoOpenCreate, prefillData, teams, hasPrefilled, form, userRole]);

  const isTeamSelectionRequired = scope.modelsToPick.includes("no-default-models");
  const isFormDisabled = isTeamSelectionRequired && !scope.selectedCreateKeyTeam;

  const submitOptions: KeySubmitOptions = {
    resetFields: () => form.resetFields(),
    accessToken,
    userID,
    existingKeys,
    extras: { ...extras, keyOwner, userId: userID, agentId: selectedAgentId },
    addKey,
    onSubmitting: () => setIsModalVisible(true),
    onCreated: (createdKey) => {
      setApiKey(createdKey);
      extras.resetBudgetEditors();
    },
  };
  const handleCreate = useKeySubmit(submitOptions);

  const resetForm = () => {
    setIsModalVisible(false);
    form.resetFields();
    extras.resetAll();
    setKeyType("llm_api");
    setSelectedAgentId(null);
    scope.clearOrganizationAndProject();
  };

  const handleOk = () => {
    resetForm();
  };

  const handleCancel = () => {
    resetForm();
    setApiKey(null);
    scope.setSelectedCreateKeyTeam(null);
  };

  const handleUserCreated = (createdUserId: string) => {
    form.setFieldsValue({ user_id: createdUserId });
    setIsCreateUserModalVisible(false);
  };

  return {
    form,
    accessToken,
    userID,
    userRole,
    premiumUser: Boolean(premiumUser),
    canEditGuardrails,
    canWrite,
    organizations: organizationsQuery.data,
    isOrganizationsLoading: organizationsQuery.isLoading,
    projects: projectsQuery.data,
    isProjectsLoading: projectsQuery.isLoading,
    enableProjectsUI: Boolean(uiSettingsData?.values?.enable_projects_ui),
    disableCustomApiKeys: Boolean(uiSettingsData?.values?.disable_custom_api_keys),
    tagOptions: tagsData ? Object.values(tagsData).map((tag) => ({ value: tag.name, label: tag.name })) : [],
    isModalVisible,
    openModal: () => setIsModalVisible(true),
    apiKey,
    keyOwner,
    setKeyOwner,
    keyType,
    setKeyType,
    selectedAgentId,
    setSelectedAgentId,
    selectedModels,
    isCreateUserModalVisible,
    setIsCreateUserModalVisible,
    isFormDisabled,
    lookups,
    userSearch,
    extras,
    scope,
    handleCreate,
    handleOk,
    handleCancel,
    handleUserCreated,
  };
};

export type CreateKeyState = ReturnType<typeof useCreateKey>;
