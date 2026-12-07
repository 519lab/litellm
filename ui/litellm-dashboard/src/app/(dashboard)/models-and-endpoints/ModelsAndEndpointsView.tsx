import { useCredentials } from "@/app/(dashboard)/hooks/credentials/useCredentials";
import { useModelCostMap } from "@/app/(dashboard)/hooks/models/useModelCostMap";
import { useModelsInfo } from "@/app/(dashboard)/hooks/models/useModels";
import { useUISettings } from "@/app/(dashboard)/hooks/uiSettings/useUISettings";
import AllModelsTab from "@/app/(dashboard)/models-and-endpoints/components/AllModelsTab";
import ModelRetrySettingsTab from "@/app/(dashboard)/models-and-endpoints/components/ModelRetrySettingsTab";
import PriceDataManagementTab from "@/app/(dashboard)/models-and-endpoints/components/PriceDataManagementTab";
import { handleAddModelSubmit } from "@/components/add_model/handle_add_model_submit";
import { Team } from "@/components/key_team_helpers/key_list";
import CredentialsPanel from "@/components/model_add/credentials";
import { Providers, getPlaceholder, getProviderModels } from "@/components/provider_info_helpers";
import { getDisplayModelName } from "@/components/view_model/model_name_display";
import { transformModelData } from "./utils/modelDataTransformer";
import { all_admin_roles, internalUserRoles, isProxyAdminRole, isUserTeamAdminForAnyTeam } from "@/utils/roles";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/cva.config";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import type { UploadProps } from "antd";
import { Form } from "antd";
import React, { useMemo, useState } from "react";
import AddModelTab from "../../../components/add_model/add_model_tab";
import HealthCheckComponent from "../../../components/model_dashboard/HealthCheckComponent";
import ModelGroupAliasSettings from "../../../components/model_group_alias_settings";
import ModelInfoView from "../../../components/model_info_view";
import NotificationsManager from "../../../components/molecules/notifications_manager";
import PassThroughSettings from "../../../components/PassThroughSettings/PassThroughSettings";
import TeamInfoView from "../../../components/team/TeamInfo";
import useAuthorized from "../hooks/useAuthorized";
import { useRouterSettingsState } from "./useRouterSettingsState";
import { DEFAULT_TAB, type EndpointTabValue, type TabAccess, getVisibleTabs, resolveActiveTab } from "./tabVisibility";

interface ModelDashboardProps {
  premiumUser: boolean;
  teams: Team[] | null;
}

const HEALTH_PAGE_SIZE = 50;

const ModelsAndEndpointsView: React.FC<ModelDashboardProps> = ({ premiumUser, teams }) => {
  const { accessToken, token, userRole, userId: userID } = useAuthorized();
  const [addModelForm] = Form.useForm();
  const [lastRefreshed, setLastRefreshed] = useState("");
  const [providerModels, setProviderModels] = useState<Array<string>>([]);
  const [selectedProvider, setSelectedProvider] = useState<Providers>(Providers.Anthropic);

  const [showAdvancedSettings, setShowAdvancedSettings] = useState<boolean>(false);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<EndpointTabValue>(DEFAULT_TAB);
  const [healthCurrentPage, setHealthCurrentPage] = useState(1);

  const queryClient = useQueryClient();
  const { data: modelDataResponse, isLoading: isLoadingModels, refetch: refetchModels } = useModelsInfo();
  const { data: healthModelDataResponse, isLoading: isLoadingHealthModels } = useModelsInfo(
    healthCurrentPage,
    HEALTH_PAGE_SIZE,
  );
  const { data: modelCostMapData, isLoading: isLoadingModelCostMap } = useModelCostMap();
  const { data: credentialsResponse, isLoading: isLoadingCredentials } = useCredentials();
  const credentialsList = credentialsResponse?.credentials || [];
  const { data: uiSettings, isLoading: isLoadingUISettings } = useUISettings();
  const routerSettingsAuth = { accessToken, token, userRole, userID };
  const routerSettings = useRouterSettingsState(routerSettingsAuth, modelDataResponse);

  const availableModelGroups = useMemo(() => {
    if (!modelDataResponse?.data) return [];
    const allModelGroups = new Set<string>();
    for (const model of modelDataResponse.data) {
      allModelGroups.add(model.model_name);
    }
    return Array.from(allModelGroups).sort();
  }, [modelDataResponse?.data]);

  const availableModelAccessGroups = useMemo(() => {
    if (!modelDataResponse?.data) return [];
    const allModelAccessGroups = new Set<string>();
    for (const model of modelDataResponse.data) {
      const modelInfo = model.model_info;
      if (modelInfo?.access_groups) {
        for (const group of modelInfo.access_groups) {
          allModelAccessGroups.add(group);
        }
      }
    }
    return Array.from(allModelAccessGroups);
  }, [modelDataResponse?.data]);

  const allModelsOnProxy = useMemo<string[]>(() => {
    if (!modelDataResponse?.data) return [];
    return modelDataResponse.data.map((model: any) => model.model_name);
  }, [modelDataResponse?.data]);

  const healthModelIdsOnProxy = useMemo<string[]>(() => {
    if (!healthModelDataResponse?.data) return [];
    return healthModelDataResponse.data
      .map((model: any) => model.model_info?.id)
      .filter((id: string | undefined): id is string => Boolean(id));
  }, [healthModelDataResponse?.data]);

  const getProviderFromModel = (model: string) => {
    if (modelCostMapData !== null && modelCostMapData !== undefined) {
      if (typeof modelCostMapData == "object" && model in modelCostMapData) {
        return modelCostMapData[model]["litellm_provider"];
      }
    }
    return "openai";
  };

  const processedModelData = useMemo(() => {
    if (!modelDataResponse?.data) return { data: [] };
    return transformModelData(modelDataResponse, getProviderFromModel);
  }, [modelDataResponse?.data, getProviderFromModel]);

  const processedHealthModelData = useMemo(() => {
    if (!healthModelDataResponse?.data) return { data: [] };
    return transformModelData(healthModelDataResponse, getProviderFromModel);
  }, [healthModelDataResponse?.data, getProviderFromModel]);

  const healthPaginationMeta = useMemo(() => {
    return {
      total_count: healthModelDataResponse?.total_count ?? 0,
      current_page: healthModelDataResponse?.current_page ?? healthCurrentPage,
      total_pages: healthModelDataResponse?.total_pages ?? 1,
      size: healthModelDataResponse?.size ?? HEALTH_PAGE_SIZE,
    };
  }, [healthModelDataResponse, healthCurrentPage]);

  const isAdmin = all_admin_roles.includes(userRole);
  const tabAccess: TabAccess = {
    isAdmin,
    isProxyAdmin: Boolean(userRole) && isProxyAdminRole(userRole),
    isInternalUser: Boolean(userRole) && internalUserRoles.includes(userRole),
    isTeamAdmin: userID ? isUserTeamAdminForAnyTeam(teams, userID) : false,
    disableModelAddForInternalUsers: uiSettings?.values?.disable_model_add_for_internal_users === true,
  };
  const visibleTabs = getVisibleTabs(tabAccess);

  const setProviderModelsFn = (provider: Providers) => {
    const _providerModels = getProviderModels(provider, modelCostMapData);
    setProviderModels(_providerModels);
  };

  const uploadProps: UploadProps = {
    name: "file",
    accept: ".json",
    pastable: false,
    beforeUpload: (file) => {
      if (file.type === "application/json") {
        const reader = new FileReader();
        reader.onload = (e) => {
          if (e.target) {
            const jsonStr = e.target.result as string;
            addModelForm.setFieldsValue({ vertex_credentials: jsonStr });
          }
        };
        reader.readAsText(file);
      }
      return false;
    },
    onChange(info) {
      if (info.file.status === "done") {
        NotificationsManager.success(`${info.file.name} file uploaded successfully`);
      } else if (info.file.status === "error") {
        NotificationsManager.fromBackend(`${info.file.name} file upload failed.`);
      }
    },
  };

  const handleRefreshClick = () => {
    const currentDate = new Date();
    setLastRefreshed(currentDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    setHealthCurrentPage(1);
    queryClient.invalidateQueries({ queryKey: ["models", "list"] });
    refetchModels();
  };

  const isLoading = isLoadingModels || isLoadingModelCostMap || isLoadingCredentials || isLoadingUISettings;

  const handleOk = async () => {
    try {
      const values = await addModelForm.validateFields();
      await handleAddModelSubmit(values, accessToken, addModelForm, handleRefreshClick);
    } catch (error: any) {
      const errorMessages =
        error.errorFields
          ?.map((field: any) => {
            return `${field.name.join(".")}: ${field.errors.join(", ")}`;
          })
          .join(" | ") || "Unknown validation error";
      NotificationsManager.fromBackend(`Please fill in the following required fields: ${errorMessages}`);
    }
  };

  if (selectedTeamId) {
    return (
      <div className="w-full h-full">
        <TeamInfoView
          teamId={selectedTeamId}
          onClose={() => setSelectedTeamId(null)}
          accessToken={accessToken}
          is_team_admin={userRole === "Admin"}
          is_proxy_admin={userRole === "Proxy Admin"}
          userModels={allModelsOnProxy}
          editTeam={false}
          onUpdate={handleRefreshClick}
          premiumUser={premiumUser}
        />
      </div>
    );
  }

  const tabPanels: Record<EndpointTabValue, React.ReactNode> = {
    "all-models": (
      <AllModelsTab
        availableModelGroups={availableModelGroups}
        availableModelAccessGroups={availableModelAccessGroups}
        setSelectedModelId={setSelectedModelId}
        setSelectedTeamId={setSelectedTeamId}
      />
    ),
    "add-model": (
      <AddModelTab
        form={addModelForm}
        handleOk={handleOk}
        selectedProvider={selectedProvider}
        setSelectedProvider={setSelectedProvider}
        providerModels={providerModels}
        setProviderModelsFn={setProviderModelsFn}
        getPlaceholder={getPlaceholder}
        uploadProps={uploadProps}
        showAdvancedSettings={showAdvancedSettings}
        setShowAdvancedSettings={setShowAdvancedSettings}
        teams={teams}
        credentials={credentialsList}
        accessToken={accessToken}
        userRole={userRole}
      />
    ),
    "llm-credentials": <CredentialsPanel uploadProps={uploadProps} />,
    "pass-through": (
      <PassThroughSettings accessToken={accessToken} userRole={userRole} userID={userID} premiumUser={premiumUser} />
    ),
    "health-status": (
      <HealthCheckComponent
        accessToken={accessToken}
        modelData={processedHealthModelData}
        all_models_on_proxy={healthModelIdsOnProxy}
        getDisplayModelName={getDisplayModelName}
        setSelectedModelId={setSelectedModelId}
        teams={teams}
        isLoading={isLoadingHealthModels}
        paginationMeta={healthPaginationMeta}
        currentPage={healthCurrentPage}
        pageSize={HEALTH_PAGE_SIZE}
        onPageChange={setHealthCurrentPage}
      />
    ),
    "model-retry-settings": (
      <ModelRetrySettingsTab
        selectedModelGroup={routerSettings.retryScope}
        setSelectedModelGroup={routerSettings.setRetryScope}
        availableModelGroups={availableModelGroups}
        globalRetryPolicy={routerSettings.globalRetryPolicy}
        setGlobalRetryPolicy={routerSettings.setGlobalRetryPolicy}
        defaultRetry={routerSettings.defaultRetry}
        modelGroupRetryPolicy={routerSettings.modelGroupRetryPolicy}
        setModelGroupRetryPolicy={routerSettings.setModelGroupRetryPolicy}
        handleSaveRetrySettings={routerSettings.handleSaveRetrySettings}
        isSaving={routerSettings.isSaving}
      />
    ),
    "model-group-alias": (
      <ModelGroupAliasSettings
        accessToken={accessToken}
        initialModelGroupAlias={routerSettings.modelGroupAlias}
        onAliasUpdate={routerSettings.setModelGroupAlias}
      />
    ),
    "price-data-reload": <PriceDataManagementTab />,
  };

  const handleTabChange = (value: unknown) => {
    const next = visibleTabs.find((tab) => tab.value === value);
    if (next) {
      setSelectedTab(next.value);
    }
  };

  return (
    <div className="mx-4 h-[75vh]">
      <div className="mt-2 flex w-full flex-col gap-2 p-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">Model Management</h2>
            <p className="text-sm text-muted-foreground">
              {isAdmin ? "Add and manage models for the proxy" : "Add models for teams you are an admin for."}
            </p>
          </div>
        </div>

        {selectedModelId && !isLoading ? (
          <ModelInfoView
            modelId={selectedModelId}
            onClose={() => {
              setSelectedModelId(null);
            }}
            accessToken={accessToken}
            userID={userID}
            userRole={userRole}
            onModelUpdate={() => {
              queryClient.invalidateQueries({ queryKey: ["models", "list"] });
              handleRefreshClick();
            }}
            modelAccessGroups={availableModelAccessGroups}
          />
        ) : (
          <Tabs
            value={resolveActiveTab(selectedTab, visibleTabs)}
            onValueChange={handleTabChange}
            className="h-[75vh] w-full gap-2"
          >
            <div className="mt-2 flex w-full items-center justify-between">
              <TabsList variant="line">
                {visibleTabs.map((tab) => (
                  <TabsTrigger key={tab.value} value={tab.value}>
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
              <div className="flex items-center gap-2 self-center">
                {lastRefreshed && (
                  <span className="text-xs text-muted-foreground">Last Refreshed: {lastRefreshed}</span>
                )}
                <Button variant="ghost" size="icon-xs" aria-label="Refresh models" onClick={handleRefreshClick}>
                  <RefreshCw />
                </Button>
              </div>
            </div>
            {visibleTabs.map((tab) => (
              <TabsContent
                key={tab.value}
                value={tab.value}
                keepMounted
                className={cn("mt-2 w-full", tab.value === "add-model" && "h-full")}
              >
                {tabPanels[tab.value]}
              </TabsContent>
            ))}
          </Tabs>
        )}
      </div>
    </div>
  );
};

export default ModelsAndEndpointsView;
