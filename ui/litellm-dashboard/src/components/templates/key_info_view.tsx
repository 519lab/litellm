import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { useProjects } from "@/app/(dashboard)/hooks/projects/useProjects";
import { useUISettings } from "@/app/(dashboard)/hooks/uiSettings/useUISettings";
import useTeams from "@/app/(dashboard)/hooks/useTeams";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatUsdAmount } from "@/lib/formatUsdAmount";
import { ArrowLeftIcon } from "@heroicons/react/outline";
import { Modal } from "antd";
import { KeyInfoHeader } from "./KeyInfoHeader";
import { useEffect, useState } from "react";
import { rolesWithWriteAccess } from "../../utils/roles";
import DeleteResourceModal from "../common_components/DeleteResourceModal";
import { KeyResponse } from "../key_team_helpers/key_list";
import NotificationManager from "../molecules/notifications_manager";
import { keyDeleteCall, keyUpdateCall } from "../networking";
import { useResetKeySpend } from "@/app/(dashboard)/hooks/keys/useResetKeySpend";
import { keyKeys } from "@/app/(dashboard)/hooks/keys/useKeys";
import { useQueryClient } from "@tanstack/react-query";
import { RegenerateKeyModal } from "../organisms/RegenerateKeyModal";
import { parseErrorMessage } from "../shared/errorUtils";
import { keyHeaderData } from "./key_info/keyInfoFormat";
import { keyPermissions } from "./key_info/keyPermissions";
import { KeyOverviewTab } from "./key_info/KeyOverviewTab";
import { KeySettingsTab, type KeySettingsTabProps } from "./key_info/KeySettingsTab";
import { buildKeyUpdatePayload, type KeyUpdateFormValues } from "./key_info/keyUpdatePayload";
import { usePolicyGuardrails } from "./key_info/usePolicyGuardrails";

interface KeyInfoViewProps {
  keyId: string;
  onClose: () => void;
  keyData: KeyResponse | undefined;
  onKeyDataUpdate?: (data: Partial<KeyResponse>) => void;
  onDelete?: () => void;
  teams: KeySettingsTabProps["teams"];
  backButtonText?: string;
}

/**
 * ─────────────────────────────────────────────────────────────────────────
 * @deprecated
 * This component is being DEPRECATED in favor of src/app/(dashboard)/virtual-keys/components/KeyInfoView.tsx
 * Please contribute to the new refactor.
 * ─────────────────────────────────────────────────────────────────────────
 */
export default function KeyInfoView({
  onClose,
  keyData,
  teams,
  onKeyDataUpdate,
  onDelete,
  backButtonText = "Back to Keys",
}: KeyInfoViewProps) {
  const { accessToken, userId: userID, userRole, premiumUser } = useAuthorized();
  const queryClient = useQueryClient();
  const canEditGuardrails = premiumUser || (userRole != null && rolesWithWriteAccess.includes(userRole));
  const { teams: teamsData } = useTeams();
  const { data: projects } = useProjects();
  const { data: uiSettingsData } = useUISettings();
  const enableProjectsUI = Boolean(uiSettingsData?.values?.enable_projects_ui);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [isRegenerateModalOpen, setIsRegenerateModalOpen] = useState(false);
  const [isResetSpendModalOpen, setIsResetSpendModalOpen] = useState(false);
  const { mutate: resetKeySpend, isPending: resetSpendLoading } = useResetKeySpend();
  const [currentKeyData, setCurrentKeyData] = useState<KeyResponse | undefined>(keyData);
  const [lastRegeneratedAt, setLastRegeneratedAt] = useState<Date | null>(null);
  const { policyGuardrails, loadingPolicies } = usePolicyGuardrails(accessToken, currentKeyData?.metadata?.policies);

  useEffect(() => {
    if (keyData) {
      setCurrentKeyData(keyData);
    }
  }, [keyData]);

  if (!currentKeyData) {
    return (
      <div className="p-4">
        <Button variant="ghost" onClick={onClose} className="mb-4">
          <ArrowLeftIcon />
          {backButtonText}
        </Button>
        <p>Key not found</p>
      </div>
    );
  }

  const handleKeyUpdate = async (formValues: KeyUpdateFormValues) => {
    try {
      if (!accessToken) return;

      const result = buildKeyUpdatePayload(formValues, currentKeyData, canEditGuardrails);
      if (result.kind === "invalid_metadata_json") {
        console.error("Error parsing metadata JSON:", result.error);
        NotificationManager.error("Invalid metadata JSON");
        return;
      }

      const newKeyValues = await keyUpdateCall(accessToken, result.payload);

      setCurrentKeyData((prevData) => (prevData ? { ...prevData, ...newKeyValues } : undefined));

      if (onKeyDataUpdate) {
        onKeyDataUpdate(newKeyValues);
      }
      NotificationManager.success("Key updated successfully");
      setIsEditing(false);
    } catch (error) {
      NotificationManager.fromBackend(parseErrorMessage(error));
      console.error("Error updating key:", error);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleteLoading(true);
      if (!accessToken) return;
      await keyDeleteCall(accessToken as string, currentKeyData.token || currentKeyData.token_id);
      NotificationManager.success("Key deleted successfully");
      await queryClient.invalidateQueries({ queryKey: keyKeys.lists() });
      if (onDelete) {
        onDelete();
      }
      onClose();
    } catch (error) {
      console.error("Error deleting the key:", error);
      NotificationManager.fromBackend(error);
    } finally {
      setDeleteLoading(false);
      setIsDeleteModalOpen(false);
    }
  };

  const handleRegenerateKeyUpdate = (updatedKeyData: Partial<KeyResponse>) => {
    setCurrentKeyData((prevData) => {
      if (!prevData) return undefined;
      return {
        ...prevData,
        ...updatedKeyData,
        created_at: new Date().toLocaleString(),
      };
    });

    setLastRegeneratedAt(new Date());

    if (onKeyDataUpdate) {
      onKeyDataUpdate({
        ...updatedKeyData,
        created_at: new Date().toLocaleString(),
      });
    }
  };

  const { canModifyKey, canResetSpend } = keyPermissions(currentKeyData, { userID, userRole, teams: teamsData });

  const handleResetSpend = () => {
    resetKeySpend(currentKeyData.token || currentKeyData.token_id, {
      onSuccess: () => {
        setCurrentKeyData((prevData) => (prevData ? { ...prevData, spend: 0 } : undefined));
        if (onKeyDataUpdate) {
          onKeyDataUpdate({ spend: 0 });
        }
        NotificationManager.success("Key spend reset to $0");
        setIsResetSpendModalOpen(false);
      },
      onError: (error) => {
        NotificationManager.fromBackend(parseErrorMessage(error));
        console.error("Error resetting key spend:", error);
      },
    });
  };

  const parentTeam = currentKeyData.team_id ? teamsData?.find((team) => team.team_id === currentKeyData.team_id) : null;

  return (
    <div className="w-full h-full overflow-y-auto p-4">
      <KeyInfoHeader
        data={keyHeaderData(currentKeyData)}
        onBack={onClose}
        onRegenerate={() => setIsRegenerateModalOpen(true)}
        onDelete={() => setIsDeleteModalOpen(true)}
        onResetSpend={canResetSpend ? () => setIsResetSpendModalOpen(true) : undefined}
        canModifyKey={canModifyKey}
        backButtonText={backButtonText}
        regenerateDisabled={!premiumUser}
        regenerateTooltip={
          !premiumUser ? "This is a LiteLLM Enterprise feature, and requires a valid key to use." : undefined
        }
      />

      <RegenerateKeyModal
        selectedToken={currentKeyData}
        visible={isRegenerateModalOpen}
        onClose={() => setIsRegenerateModalOpen(false)}
        onKeyUpdate={handleRegenerateKeyUpdate}
      />

      <DeleteResourceModal
        isOpen={isDeleteModalOpen}
        title="Delete Key"
        alertMessage="This action is irreversible and will immediately revoke access for any applications using this key."
        message="Are you sure you want to delete this Virtual Key?"
        resourceInformationTitle="Key Information"
        resourceInformation={[
          {
            label: "Key Alias",
            value: currentKeyData?.key_alias || "-",
          },
          {
            label: "Key ID",
            value: currentKeyData?.token_id || currentKeyData?.token || "-",
            code: true,
          },
          {
            label: "Team ID",
            value: currentKeyData?.team_id || "-",
            code: true,
          },
          {
            label: "Spend",
            value: formatUsdAmount(currentKeyData?.spend ?? 0, 4),
          },
        ]}
        onCancel={() => setIsDeleteModalOpen(false)}
        onOk={handleDelete}
        confirmLoading={deleteLoading}
        requiredConfirmation={currentKeyData?.key_alias}
      />

      <Modal
        title="Reset Key Spend"
        open={isResetSpendModalOpen}
        onOk={handleResetSpend}
        onCancel={() => setIsResetSpendModalOpen(false)}
        okText="Reset"
        okButtonProps={{ danger: true }}
        confirmLoading={resetSpendLoading}
      >
        <p>
          Reset spend for <strong>{currentKeyData?.key_alias || currentKeyData?.token_id || "this key"}</strong> to{" "}
          <strong>$0</strong>?
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Current spend: <strong>{formatUsdAmount(currentKeyData.spend, 4)}</strong>. Spend history is preserved in
          logs. This resets the current period spend counter, the same as an automatic budget reset.
        </p>
      </Modal>

      <Tabs defaultValue="overview">
        <TabsList className="mb-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" keepMounted>
          <KeyOverviewTab
            keyData={currentKeyData}
            parentTeam={parentTeam}
            accessToken={accessToken}
            policyGuardrails={policyGuardrails}
            loadingPolicies={loadingPolicies}
          />
        </TabsContent>

        <TabsContent value="settings" keepMounted>
          <KeySettingsTab
            keyData={currentKeyData}
            isEditing={isEditing}
            canModifyKey={canModifyKey}
            onStartEdit={() => setIsEditing(true)}
            onCancelEdit={() => setIsEditing(false)}
            onSubmit={handleKeyUpdate}
            teams={teams}
            accessToken={accessToken}
            userID={userID}
            userRole={userRole}
            premiumUser={premiumUser}
            lastRegeneratedAt={lastRegeneratedAt}
            enableProjectsUI={enableProjectsUI}
            projects={projects}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
