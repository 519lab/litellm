import type { FormInstance } from "antd";
import { Button, Form, Radio, Select, Tag } from "antd";
import React from "react";
import { ProjectResponse } from "@/app/(dashboard)/hooks/projects/useProjects";
import OrganizationDropdown from "../../common_components/OrganizationDropdown";
import ProjectDropdown from "../../common_components/ProjectDropdown";
import TeamDropdown from "../../common_components/team_dropdown";
import { Team } from "../../key_team_helpers/key_list";
import { Organization } from "../../networking";
import { FieldLabel, SectionTitle } from "./formLayout";
import { AgentSummary, KeyOwner, UserOption } from "./types";
import { KeyScope } from "./useKeyScope";
import { UserSearch } from "./useUserSearch";

interface KeyOwnershipSectionProps {
  readonly form: FormInstance;
  readonly team: Team | null;
  readonly teams: Team[] | null;
  readonly userRole: string | null;
  readonly keyOwner: KeyOwner;
  readonly onKeyOwnerChange: (owner: KeyOwner) => void;
  readonly userSearch: UserSearch;
  readonly onCreateUser: () => void;
  readonly agentsList: readonly AgentSummary[];
  readonly selectedAgentId: string | null;
  readonly onAgentChange: (agentId: string) => void;
  readonly organizations: Organization[] | undefined;
  readonly isOrganizationsLoading: boolean;
  readonly enableProjectsUI: boolean;
  readonly projects: ProjectResponse[] | undefined;
  readonly isProjectsLoading: boolean;
  readonly scope: KeyScope;
}

const KeyOwnershipSection = ({
  form,
  team,
  teams,
  userRole,
  keyOwner,
  onKeyOwnerChange,
  userSearch,
  onCreateUser,
  agentsList,
  selectedAgentId,
  onAgentChange,
  organizations,
  isOrganizationsLoading,
  enableProjectsUI,
  projects,
  isProjectsLoading,
  scope,
}: KeyOwnershipSectionProps) => (
  <div className="mb-8">
    <SectionTitle>Key Ownership</SectionTitle>
    <Form.Item label={<FieldLabel label="Owned By" tooltip="Select who will own this Virtual Key" />} className="mb-4">
      <Radio.Group onChange={(e) => onKeyOwnerChange(e.target.value)} value={keyOwner}>
        <Radio value="you">You</Radio>
        <Radio value="service_account">Service Account</Radio>
        {userRole === "Admin" && <Radio value="another_user">Another User</Radio>}
        <Radio value="agent">
          Agent <Tag color="purple">New</Tag>
        </Radio>
      </Radio.Group>
    </Form.Item>

    {keyOwner === "another_user" && (
      <Form.Item
        label={<FieldLabel label="User ID" tooltip="The user who will own this key and be responsible for its usage" />}
        name="user_id"
        className="mt-4"
        rules={[
          {
            required: keyOwner === "another_user",
            message: `Please input the user ID of the user you are assigning the key to`,
          },
        ]}
      >
        <div>
          <div className="mb-2 flex">
            <Select
              showSearch
              placeholder="Type email to search for users"
              filterOption={false}
              onSearch={userSearch.handleUserSearch}
              onSelect={(_value, option) => form.setFieldsValue({ user_id: (option as UserOption).user.user_id })}
              options={userSearch.userOptions}
              loading={userSearch.userSearchLoading}
              allowClear
              style={{ width: "100%" }}
              notFoundContent={userSearch.userSearchLoading ? "Searching..." : "No users found"}
            />
            <Button onClick={onCreateUser} style={{ marginLeft: "8px" }}>
              Create User
            </Button>
          </div>
          <div className="text-xs text-muted-foreground">Search by email to find users</div>
        </div>
      </Form.Item>
    )}
    {keyOwner === "agent" && (
      <div className="mt-4 rounded-md border border-accent-2/30 bg-accent-2/10 p-4">
        <div className="mb-3">
          <span className="text-sm font-medium text-foreground">
            Select Agent <span className="text-err">*</span>
          </span>
        </div>
        <Select
          showSearch
          placeholder="Select an agent"
          style={{ width: "100%" }}
          value={selectedAgentId}
          onChange={onAgentChange}
          filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
          options={agentsList.map((a) => ({
            label: a.agent_name || a.agent_id,
            value: a.agent_id,
          }))}
        />
        <div className="mt-2 text-xs text-muted-foreground">
          This key will be used by the selected agent to make requests to LiteLLM
        </div>
      </div>
    )}
    <Form.Item
      label={
        <FieldLabel
          label="Organization"
          tooltip="The organization this key belongs to. Selecting an organization filters the available teams."
        />
      }
      name="organization_id"
      className="mt-4"
    >
      <OrganizationDropdown
        organizations={organizations}
        loading={isOrganizationsLoading}
        disabled={userRole !== "Admin"}
        onChange={scope.handleOrganizationChange}
      />
    </Form.Item>
    <Form.Item
      label={
        <FieldLabel
          label="Team"
          tooltip="The team this key belongs to, which determines available models and budget limits"
        />
      }
      name="team_id"
      initialValue={team ? team.team_id : null}
      className="mt-4"
      rules={[
        {
          required: keyOwner === "service_account",
          message: "Please select a team for the service account",
        },
      ]}
      help={keyOwner === "service_account" ? "required" : ""}
    >
      <TeamDropdown
        disabled={scope.selectedProjectId !== null}
        organizationId={scope.selectedOrganizationId}
        onTeamSelect={scope.handleTeamSelect}
      />
    </Form.Item>
    {enableProjectsUI && (
      <Form.Item
        label={
          <FieldLabel
            label="Project"
            tooltip="Assign this key to a project. Selecting a project will lock the team to the project's team."
          />
        }
        name="project_id"
        className="mt-4"
      >
        <ProjectDropdown
          projects={projects}
          teamId={scope.selectedCreateKeyTeam?.team_id}
          loading={isProjectsLoading || !teams}
          onChange={scope.handleProjectChange}
        />
      </Form.Item>
    )}
  </div>
);

export default KeyOwnershipSection;
