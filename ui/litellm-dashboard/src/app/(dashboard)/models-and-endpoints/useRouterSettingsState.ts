import { useUpdateRetryPolicy } from "@/app/(dashboard)/hooks/routerSettings/useUpdateRetryPolicy";
import NotificationsManager from "@/components/molecules/notifications_manager";
import { getCallbacksCall } from "@/components/networking";
import { useCallback, useEffect, useState } from "react";

export interface RetryPolicyObject {
  [key: string]: { [retryPolicyKey: string]: number } | undefined;
}

export interface GlobalRetryPolicyObject {
  [retryPolicyKey: string]: number;
}

interface RouterSettings {
  model_group_retry_policy?: RetryPolicyObject | null;
  retry_policy?: GlobalRetryPolicyObject | null;
  num_retries?: number | null;
  model_group_alias?: { [key: string]: string } | null;
}

interface RouterSettingsAuth {
  accessToken: string | null;
  token: string | null;
  userRole: string;
  userID: string | null;
}

export const useRouterSettingsState = (
  { accessToken, token, userRole, userID }: RouterSettingsAuth,
  reloadKey: unknown,
) => {
  const [retryScope, setRetryScope] = useState<string | null>("global");
  const [modelGroupRetryPolicy, setModelGroupRetryPolicy] = useState<RetryPolicyObject | null>(null);
  const [globalRetryPolicy, setGlobalRetryPolicy] = useState<GlobalRetryPolicyObject | null>(null);
  const [defaultRetry, setDefaultRetry] = useState<number>(0);
  const [modelGroupAlias, setModelGroupAlias] = useState<{ [key: string]: string }>({});
  const updateRetryPolicy = useUpdateRetryPolicy(accessToken);

  const fetchRouterSettings = useCallback(async (): Promise<RouterSettings | null> => {
    if (!accessToken || !userID || !userRole) {
      return null;
    }
    try {
      const routerSettingsInfo = await getCallbacksCall(accessToken, userID, userRole);
      return routerSettingsInfo.router_settings;
    } catch (error) {
      console.error("Error fetching model data:", error);
      return null;
    }
  }, [accessToken, userID, userRole]);

  const applyRouterSettings = useCallback((routerSettings: RouterSettings) => {
    setModelGroupRetryPolicy(routerSettings.model_group_retry_policy ?? null);
    setGlobalRetryPolicy(routerSettings.retry_policy ?? null);
    setDefaultRetry(routerSettings.num_retries ?? 2);
    setModelGroupAlias(routerSettings.model_group_alias || {});
  }, []);

  const loadRetrySettings = useCallback(async () => {
    const routerSettings = await fetchRouterSettings();
    if (routerSettings) {
      applyRouterSettings(routerSettings);
    }
  }, [fetchRouterSettings, applyRouterSettings]);

  const handleSaveRetrySettings = () => {
    updateRetryPolicy.mutate(
      {
        retry_policy: globalRetryPolicy,
        model_group_retry_policy: modelGroupRetryPolicy,
      },
      {
        onSuccess: () => {
          NotificationsManager.success("Retry settings saved successfully");
          loadRetrySettings();
        },
        onError: () => {
          NotificationsManager.fromBackend("Failed to save retry settings");
        },
      },
    );
  };

  useEffect(() => {
    const isAuthenticated = Boolean(accessToken && token && userRole && userID);
    if (!isAuthenticated || !reloadKey) {
      return;
    }
    let active = true;
    void (async () => {
      const routerSettings = await fetchRouterSettings();
      if (active && routerSettings) {
        applyRouterSettings(routerSettings);
      }
    })();
    return () => {
      active = false;
    };
  }, [accessToken, token, userRole, userID, reloadKey, fetchRouterSettings, applyRouterSettings]);

  return {
    retryScope,
    setRetryScope,
    modelGroupRetryPolicy,
    setModelGroupRetryPolicy,
    globalRetryPolicy,
    setGlobalRetryPolicy,
    defaultRetry,
    modelGroupAlias,
    setModelGroupAlias,
    handleSaveRetrySettings,
    isSaving: updateRetryPolicy.isPending,
  };
};
