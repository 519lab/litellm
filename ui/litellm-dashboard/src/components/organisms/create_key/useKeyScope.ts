import type { FormInstance } from "antd";
import { useEffect, useState } from "react";
import { ProjectResponse } from "@/app/(dashboard)/hooks/projects/useProjects";
import { Team } from "../../key_team_helpers/key_list";
import { fetchTeamModels, mergeTeamModelOptions } from "./modelOptions";
import { selectPrefillModels } from "./prefill";

export interface KeyScopeOptions {
  readonly form: FormInstance;
  readonly team: Team | null;
  readonly teams: Team[] | null;
  readonly projects: ProjectResponse[] | undefined;
  readonly accessToken: string | null;
  readonly userID: string | null;
  readonly userRole: string | null;
}

export interface KeyScope {
  readonly selectedCreateKeyTeam: Team | null;
  readonly setSelectedCreateKeyTeam: (team: Team | null) => void;
  readonly selectedOrganizationId: string | null;
  readonly selectedProjectId: string | null;
  readonly modelsToPick: string[];
  readonly setPendingPrefillModels: (models: string[]) => void;
  readonly handleOrganizationChange: (orgId: string) => void;
  readonly handleTeamSelect: (team: Team | null) => void;
  readonly handleProjectChange: (projectId: string) => void;
  readonly clearOrganizationAndProject: () => void;
}

export const useKeyScope = ({
  form,
  team,
  teams,
  projects,
  accessToken,
  userID,
  userRole,
}: KeyScopeOptions): KeyScope => {
  const [selectedCreateKeyTeam, setSelectedCreateKeyTeam] = useState<Team | null>(team);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [modelsToPick, setModelsToPick] = useState<string[]>([]);
  const [pendingPrefillModels, setPendingPrefillModels] = useState<string[] | null>(null);

  useEffect(() => {
    if (selectedProjectId) {
      const project = projects?.find((p) => p.project_id === selectedProjectId);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the model options are derived from the selected project without a fetch; moved unchanged from create_key_button.tsx
      setModelsToPick(project?.models ?? []);
      form.setFieldValue("models", []);
      return;
    }
    if (userID && userRole && accessToken) {
      fetchTeamModels(userID, userRole, accessToken, selectedCreateKeyTeam?.team_id ?? null).then((models) => {
        setModelsToPick(mergeTeamModelOptions(selectedCreateKeyTeam?.models ?? [], models));
      });
    }
    if (!pendingPrefillModels) {
      form.setFieldValue("models", []);
    }
    form.setFieldValue("allowed_mcp_servers_and_groups", { servers: [], accessGroups: [] });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-running on pendingPrefillModels or projects would clear a deep-linked model selection; kept as in create_key_button.tsx
  }, [selectedCreateKeyTeam, selectedProjectId, accessToken, userID, userRole, form]);

  useEffect(() => {
    if (!pendingPrefillModels || pendingPrefillModels.length === 0) {
      return;
    }
    if (!modelsToPick || modelsToPick.length === 0) {
      return;
    }

    const validModels = selectPrefillModels(pendingPrefillModels, modelsToPick);
    if (validModels.length > 0) {
      form.setFieldsValue({ models: validModels });
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the deferred prefill is consumed once the model list arrives; moved unchanged from create_key_button.tsx
    setPendingPrefillModels(null);
  }, [pendingPrefillModels, modelsToPick, form]);

  useEffect(() => {
    if (!selectedProjectId || !teams) return;
    const project = projects?.find((p) => p.project_id === selectedProjectId);
    if (!project?.team_id) return;
    if (selectedCreateKeyTeam?.team_id === project.team_id) return;
    const projectTeam = teams.find((t) => t.team_id === project.team_id) || null;
    if (projectTeam) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs the team when teams load after a project was picked; moved unchanged from create_key_button.tsx
      setSelectedCreateKeyTeam(projectTeam);
      form.setFieldValue("team_id", projectTeam.team_id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of teams, project or project list should resync the team; kept as in create_key_button.tsx
  }, [teams, selectedProjectId, projects]);

  const handleOrganizationChange = (orgId: string) => {
    setSelectedOrganizationId(orgId || null);
    setSelectedCreateKeyTeam(null);
    setSelectedProjectId(null);
    form.setFieldValue("team_id", undefined);
    form.setFieldValue("project_id", undefined);
  };

  const handleTeamSelect = (selectedTeam: Team | null) => {
    setSelectedCreateKeyTeam(selectedTeam);
    setSelectedProjectId(null);
    form.setFieldValue("project_id", undefined);
    if (selectedTeam?.organization_id) {
      setSelectedOrganizationId(selectedTeam.organization_id);
      form.setFieldValue("organization_id", selectedTeam.organization_id);
    } else if (!selectedTeam) {
      setSelectedOrganizationId(null);
      form.setFieldValue("organization_id", undefined);
    }
  };

  const handleProjectChange = (projectId: string) => {
    if (!projectId) {
      setSelectedProjectId(null);
      setSelectedCreateKeyTeam(null);
      form.setFieldValue("team_id", undefined);
      return;
    }
    setSelectedProjectId(projectId);
  };

  const clearOrganizationAndProject = () => {
    setSelectedOrganizationId(null);
    setSelectedProjectId(null);
  };

  return {
    selectedCreateKeyTeam,
    setSelectedCreateKeyTeam,
    selectedOrganizationId,
    selectedProjectId,
    modelsToPick,
    setPendingPrefillModels,
    handleOrganizationChange,
    handleTeamSelect,
    handleProjectChange,
    clearOrganizationAndProject,
  };
};
