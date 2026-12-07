import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ProjectResponse } from "@/app/(dashboard)/hooks/projects/useProjects";
import type { ComponentProps } from "react";
import type { KeyResponse } from "../../key_team_helpers/key_list";
import { KeyEditView } from "../key_edit_view";
import { KeySettingsDetails } from "./KeySettingsDetails";
import type { KeyUpdateFormValues } from "./keyUpdatePayload";

type KeyEditViewProps = ComponentProps<typeof KeyEditView>;

export interface KeySettingsTabProps {
  readonly keyData: KeyResponse;
  readonly isEditing: boolean;
  readonly canModifyKey: boolean;
  readonly onStartEdit: () => void;
  readonly onCancelEdit: () => void;
  readonly onSubmit: (values: KeyUpdateFormValues) => Promise<void>;
  readonly teams: KeyEditViewProps["teams"];
  readonly accessToken: KeyEditViewProps["accessToken"];
  readonly userID: KeyEditViewProps["userID"];
  readonly userRole: KeyEditViewProps["userRole"];
  readonly premiumUser: KeyEditViewProps["premiumUser"];
  readonly lastRegeneratedAt: Date | null;
  readonly enableProjectsUI: boolean;
  readonly projects: readonly ProjectResponse[] | undefined;
}

export function KeySettingsTab({
  keyData,
  isEditing,
  canModifyKey,
  onStartEdit,
  onCancelEdit,
  onSubmit,
  teams,
  accessToken,
  userID,
  userRole,
  premiumUser,
  lastRegeneratedAt,
  enableProjectsUI,
  projects,
}: KeySettingsTabProps) {
  return (
    <Card>
      <CardContent>
        <div className="mb-4 flex items-center justify-between">
          <p className="font-display text-lg font-medium">Key Settings</p>
          {!isEditing && canModifyKey && <Button onClick={onStartEdit}>Edit Settings</Button>}
        </div>

        {isEditing ? (
          <KeyEditView
            keyData={keyData}
            onCancel={onCancelEdit}
            onSubmit={onSubmit}
            teams={teams}
            accessToken={accessToken}
            userID={userID}
            userRole={userRole}
            premiumUser={premiumUser}
          />
        ) : (
          <KeySettingsDetails
            keyData={keyData}
            accessToken={accessToken}
            lastRegeneratedAt={lastRegeneratedAt}
            enableProjectsUI={enableProjectsUI}
            projects={projects}
          />
        )}
      </CardContent>
    </Card>
  );
}
