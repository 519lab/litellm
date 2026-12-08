"use client";
import { Button as AntButton, Form, Modal } from "antd";
import { Plus } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import { CreateUserButton } from "../CreateUserButton";
import { Team } from "../key_team_helpers/key_list";
import KeyDetailsSection from "./create_key/KeyDetailsSection";
import KeyOwnershipSection from "./create_key/KeyOwnershipSection";
import OptionalSettingsSection from "./create_key/OptionalSettingsSection";
import SaveKeyModal from "./create_key/SaveKeyModal";
import { CreateKeyPrefillData } from "./create_key/types";
import { CreateKeyOptions, useCreateKey } from "./create_key/useCreateKey";

export { fetchTeamModels, fetchUserModels } from "./create_key/modelOptions";
export type { CreateKeyPrefillData } from "./create_key/types";

interface CreateKeyProps {
  team: Team | null;
  data: any[] | null;
  teams: Team[] | null;
  addKey: (data: any) => void;
  autoOpenCreate?: boolean;
  prefillData?: CreateKeyPrefillData;
}

/**
 * ─────────────────────────────────────────────────────────────────────────
 * @deprecated
 * This component is being DEPRECATED in favor of src/app/(dashboard)/virtual-keys/components/CreateKey.tsx
 * Please contribute to the new refactor.
 * ─────────────────────────────────────────────────────────────────────────
 */
const CreateKey: React.FC<CreateKeyProps> = ({ team, teams, data, addKey, autoOpenCreate, prefillData }) => {
  const options: CreateKeyOptions = { team, teams, existingKeys: data, addKey, autoOpenCreate, prefillData };
  const state = useCreateKey(options);
  const { form, scope, extras, lookups, isFormDisabled } = state;

  return (
    <div>
      {state.canWrite && (
        <Button className="mx-auto" onClick={state.openModal} data-testid="create-key-button">
          <Plus aria-hidden />
          Create key
        </Button>
      )}
      <Modal open={state.isModalVisible} width={1000} footer={null} onOk={state.handleOk} onCancel={state.handleCancel}>
        <Form
          form={form}
          onFinish={state.handleCreate}
          labelCol={{ span: 8 }}
          wrapperCol={{ span: 16 }}
          labelAlign="left"
        >
          <KeyOwnershipSection
            form={form}
            team={team}
            teams={teams}
            userRole={state.userRole}
            keyOwner={state.keyOwner}
            onKeyOwnerChange={state.setKeyOwner}
            userSearch={state.userSearch}
            onCreateUser={() => state.setIsCreateUserModalVisible(true)}
            agentsList={lookups.agentsList}
            selectedAgentId={state.selectedAgentId}
            onAgentChange={state.setSelectedAgentId}
            organizations={state.organizations}
            isOrganizationsLoading={state.isOrganizationsLoading}
            enableProjectsUI={state.enableProjectsUI}
            projects={state.projects}
            isProjectsLoading={state.isProjectsLoading}
            scope={scope}
          />

          {isFormDisabled && (
            <div className="mb-8 rounded-md border border-info/30 bg-info/10 p-4">
              <p className="text-sm text-info">
                Please select a team to continue configuring your Virtual Key. If you do not see any teams, please
                contact your Proxy Admin to either provide you with access to models or to add you to a team.
              </p>
            </div>
          )}

          {!isFormDisabled && (
            <KeyDetailsSection
              form={form}
              keyOwner={state.keyOwner}
              keyType={state.keyType}
              onKeyTypeChange={state.setKeyType}
              modelsToPick={scope.modelsToPick}
              selectedModels={state.selectedModels}
              selectedTeam={scope.selectedCreateKeyTeam}
              selectedProjectId={scope.selectedProjectId}
            />
          )}

          {!isFormDisabled && (
            <OptionalSettingsSection
              form={form}
              team={team}
              accessToken={state.accessToken}
              premiumUser={state.premiumUser}
              canEditGuardrails={state.canEditGuardrails}
              disableCustomApiKeys={state.disableCustomApiKeys}
              tagOptions={state.tagOptions}
              modelsToPick={scope.modelsToPick}
              selectedTeamId={scope.selectedCreateKeyTeam?.team_id ?? null}
              lookups={lookups}
              extras={extras}
            />
          )}

          <div style={{ textAlign: "right", marginTop: "10px" }}>
            <AntButton htmlType="submit" disabled={isFormDisabled} style={{ opacity: isFormDisabled ? 0.5 : 1 }}>
              Create Key
            </AntButton>
          </div>
        </Form>
      </Modal>

      {state.isCreateUserModalVisible && (
        <Modal
          title="Create New User"
          open={state.isCreateUserModalVisible}
          onCancel={() => state.setIsCreateUserModalVisible(false)}
          footer={null}
          width={800}
        >
          <CreateUserButton
            userID={state.userID}
            accessToken={state.accessToken}
            teams={teams}
            possibleUIRoles={lookups.possibleUIRoles}
            onUserCreated={state.handleUserCreated}
            isEmbedded={true}
          />
        </Modal>
      )}

      {state.apiKey && (
        <SaveKeyModal
          apiKey={state.apiKey}
          open={state.isModalVisible}
          onOk={state.handleOk}
          onCancel={state.handleCancel}
        />
      )}
    </div>
  );
};

export default CreateKey;
