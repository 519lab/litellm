import { useQueryClient } from "@tanstack/react-query";
import { keyKeys } from "@/app/(dashboard)/hooks/keys/useKeys";
import NotificationsManager from "../../molecules/notifications_manager";
import { keyCreateCall, keyCreateServiceAccountCall } from "../../networking";
import { simplifyKeyGenerateError } from "../utils";
import {
  buildKeyCreatePayload,
  duplicateKeyAliasError,
  isDuplicateKeyAlias,
  KeyCreateExtras,
} from "./keyCreatePayload";
import { ExistingKey, KeyFormValues } from "./types";

export interface CreatedKeyResponse {
  readonly key: string;
  readonly [field: string]: unknown;
}

export interface KeySubmitOptions {
  readonly resetFields: () => void;
  readonly accessToken: string;
  readonly userID: string;
  readonly existingKeys: readonly ExistingKey[] | null;
  readonly extras: KeyCreateExtras;
  readonly addKey: (response: CreatedKeyResponse) => void;
  readonly onSubmitting: () => void;
  readonly onCreated: (apiKey: string) => void;
}

const stringOr = <T>(value: unknown, fallback: T): string | T => (typeof value === "string" ? value : fallback);

export const useKeySubmit = ({
  resetFields,
  accessToken,
  userID,
  existingKeys,
  extras,
  addKey,
  onSubmitting,
  onCreated,
}: KeySubmitOptions) => {
  const queryClient = useQueryClient();

  return async (formValues: KeyFormValues): Promise<void> => {
    try {
      const newKeyAlias = stringOr(formValues?.key_alias, "");
      const newKeyTeamId = stringOr(formValues?.team_id, null);

      if (isDuplicateKeyAlias(existingKeys, newKeyAlias, newKeyTeamId)) {
        NotificationsManager.fromBackend(simplifyKeyGenerateError(duplicateKeyAliasError(newKeyAlias, newKeyTeamId)));
        return;
      }

      NotificationsManager.info("Making API Call");
      onSubmitting();

      if (extras.keyOwner === "agent" && !extras.agentId) {
        NotificationsManager.fromBackend("Please select an agent");
        return;
      }

      const payload = buildKeyCreatePayload(formValues, extras);
      const response: CreatedKeyResponse =
        extras.keyOwner === "service_account"
          ? await keyCreateServiceAccountCall(accessToken, { ...payload })
          : await keyCreateCall(accessToken, userID, { ...payload });

      addKey(response);
      queryClient.invalidateQueries({ queryKey: keyKeys.lists() });

      onCreated(response["key"]);
      NotificationsManager.success("Virtual Key Created");
      resetFields();
      localStorage.removeItem("userData" + userID);
    } catch (error) {
      NotificationsManager.fromBackend(simplifyKeyGenerateError(error));
    }
  };
};
