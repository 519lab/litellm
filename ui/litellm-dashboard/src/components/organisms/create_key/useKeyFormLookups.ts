import { useEffect, useState } from "react";
import {
  getAgentsList,
  getGuardrailsList,
  getPoliciesList,
  getPossibleUserRoles,
  getPromptsList,
} from "../../networking";
import { fetchUserModels } from "./modelOptions";
import { AgentSummary } from "./types";

export interface KeyFormLookups {
  readonly userModels: readonly string[];
  readonly agentsList: readonly AgentSummary[];
  readonly guardrailsList: readonly string[];
  readonly policiesList: readonly string[];
  readonly promptsList: readonly string[];
  readonly possibleUIRoles: Record<string, Record<string, string>>;
}

const POSSIBLE_ROLES_CACHE_KEY = "possibleUserRoles";

export const useKeyFormLookups = (
  accessToken: string,
  userID: string | null,
  userRole: string | null,
): KeyFormLookups => {
  const [userModels, setUserModels] = useState<string[]>([]);
  const [agentsList, setAgentsList] = useState<AgentSummary[]>([]);
  const [guardrailsList, setGuardrailsList] = useState<string[]>([]);
  const [policiesList, setPoliciesList] = useState<string[]>([]);
  const [promptsList, setPromptsList] = useState<string[]>([]);
  const [possibleUIRoles, setPossibleUIRoles] = useState<Record<string, Record<string, string>>>({});

  useEffect(() => {
    if (userID && userRole && accessToken) {
      fetchUserModels(userID, userRole, accessToken, setUserModels);
    }
  }, [accessToken, userID, userRole]);

  useEffect(() => {
    if (accessToken) {
      getAgentsList(accessToken)
        .then((res) => setAgentsList(res?.agents || []))
        .catch(() => setAgentsList([]));
    }
  }, [accessToken]);

  useEffect(() => {
    const fetchGuardrails = async () => {
      try {
        const response = await getGuardrailsList(accessToken);
        setGuardrailsList(response.guardrails.map((g: { guardrail_name: string }) => g.guardrail_name));
      } catch (error) {
        console.error("Failed to fetch guardrails:", error);
      }
    };

    const fetchPolicies = async () => {
      try {
        const response = await getPoliciesList(accessToken);
        setPoliciesList(response.policies.map((p: { policy_name: string }) => p.policy_name));
      } catch (error) {
        console.error("Failed to fetch policies:", error);
      }
    };

    const fetchPrompts = async () => {
      try {
        const response = await getPromptsList(accessToken);
        setPromptsList(response.prompts.map((prompt) => prompt.prompt_id));
      } catch (error) {
        console.error("Failed to fetch prompts:", error);
      }
    };

    fetchGuardrails();
    fetchPolicies();
    fetchPrompts();
  }, [accessToken]);

  useEffect(() => {
    const fetchPossibleRoles = async () => {
      try {
        if (accessToken) {
          const cachedRoles = sessionStorage.getItem(POSSIBLE_ROLES_CACHE_KEY);
          if (cachedRoles) {
            setPossibleUIRoles(JSON.parse(cachedRoles));
          } else {
            const availableUserRoles = await getPossibleUserRoles(accessToken);
            sessionStorage.setItem(POSSIBLE_ROLES_CACHE_KEY, JSON.stringify(availableUserRoles));
            setPossibleUIRoles(availableUserRoles);
          }
        }
      } catch (error) {
        console.error("Error fetching possible user roles:", error);
      }
    };

    fetchPossibleRoles();
  }, [accessToken]);

  return { userModels, agentsList, guardrailsList, policiesList, promptsList, possibleUIRoles };
};
