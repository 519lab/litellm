import { excludeProxyWideSentinel } from "../../key_team_helpers/fetch_available_models_team_key";
import { modelAvailableCall } from "../../networking";

interface ModelListResponse {
  readonly data: readonly { readonly id: string }[];
}

const modelIds = (response: ModelListResponse): string[] => response.data.map((element) => element.id);

export const fetchTeamModels = async (
  userID: string,
  userRole: string,
  accessToken: string,
  teamID: string | null,
): Promise<string[]> => {
  try {
    if (userID === null || userRole === null) {
      return [];
    }

    if (accessToken !== null) {
      const modelAvailable: ModelListResponse = await modelAvailableCall(
        accessToken,
        userID,
        userRole,
        true,
        teamID,
        true,
      );
      return modelIds(modelAvailable);
    }
    return [];
  } catch (error) {
    console.error("Error fetching user models:", error);
    return [];
  }
};

export const fetchUserModels = async (
  userID: string,
  userRole: string,
  accessToken: string,
  setUserModels: (models: string[]) => void,
) => {
  try {
    if (userID === null || userRole === null) {
      return;
    }

    if (accessToken !== null) {
      const modelAvailable: ModelListResponse = await modelAvailableCall(accessToken, userID, userRole);
      setUserModels(modelIds(modelAvailable));
    }
  } catch (error) {
    console.error("Error fetching user models:", error);
  }
};

export const mergeTeamModelOptions = (teamModels: readonly string[], availableModels: readonly string[]): string[] =>
  excludeProxyWideSentinel(Array.from(new Set([...teamModels, ...availableModels])));
