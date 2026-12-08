import { useEffect, useState } from "react";
import { getPolicyInfoWithGuardrails } from "../../networking";

export interface PolicyGuardrailsState {
  readonly policyGuardrails: Readonly<Record<string, readonly string[]>>;
  readonly loadingPolicies: boolean;
}

const resolvedGuardrails = (policyInfo: unknown): readonly string[] => {
  const resolved: unknown = Reflect.get(Object(policyInfo), "resolved_guardrails");
  return Array.isArray(resolved) ? resolved.filter((name): name is string => typeof name === "string") : [];
};

const fetchPolicyGuardrails = async (
  accessToken: string,
  policyName: string,
): Promise<readonly [string, readonly string[]]> => {
  try {
    return [policyName, resolvedGuardrails(await getPolicyInfoWithGuardrails(accessToken, policyName))];
  } catch (error) {
    console.error(`Failed to fetch guardrails for policy ${policyName}:`, error);
    return [policyName, []];
  }
};

export function usePolicyGuardrails(accessToken: string | null, policies: unknown): PolicyGuardrailsState {
  const [policyGuardrails, setPolicyGuardrails] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [loadingPolicies, setLoadingPolicies] = useState(false);

  useEffect(() => {
    if (!accessToken || !Array.isArray(policies) || policies.length === 0) {
      return;
    }
    const load = async () => {
      setLoadingPolicies(true);
      try {
        const entries = await Promise.all(
          policies.map((policyName: string) => fetchPolicyGuardrails(accessToken, policyName)),
        );
        setPolicyGuardrails(Object.fromEntries(entries));
      } finally {
        setLoadingPolicies(false);
      }
    };
    void load();
  }, [accessToken, policies]);

  return { policyGuardrails, loadingPolicies };
}
