import { isProxyAdminRole, isUserTeamAdminForSingleTeam } from "../../../utils/roles";
import type { KeyResponse, Team } from "../../key_team_helpers/key_list";

export interface KeyPermissions {
  readonly canModifyKey: boolean;
  readonly canResetSpend: boolean;
}

interface KeyViewer {
  readonly userID: string | null;
  readonly userRole: string | null;
  readonly teams: readonly Team[] | null;
}

export function keyPermissions(keyData: KeyResponse, { userID, userRole, teams }: KeyViewer): KeyPermissions {
  const keyTeam = teams?.find((team) => team.team_id === keyData.team_id);
  const isTeamAdminForKey =
    teams != null && isUserTeamAdminForSingleTeam(keyTeam?.members_with_roles ?? null, userID || "");
  const canResetSpend = isProxyAdminRole(userRole || "") || isTeamAdminForKey;
  const isEditableOwner = userID === keyData.user_id && userRole !== "Internal Viewer";
  return { canResetSpend, canModifyKey: canResetSpend || isEditableOwner };
}
