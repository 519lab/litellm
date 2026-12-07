import type { ComponentProps } from "react";
import type { KeyResponse } from "../../key_team_helpers/key_list";
import type { KeyInfoHeader } from "../KeyInfoHeader";

export function formatKeyTimestamp(timestamp: string | Date): string {
  const date = new Date(timestamp);
  const dateStr = date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const timeStr = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${dateStr} at ${timeStr}`;
}

export function keyHeaderData(keyData: KeyResponse): ComponentProps<typeof KeyInfoHeader>["data"] {
  const creator = keyData.created_by_user;
  const createdBy = [creator?.user_alias, creator?.user_email, keyData.created_by].find(Boolean) || "";
  return {
    keyName: keyData.key_alias || "Virtual Key",
    keyId: keyData.token_id || keyData.token,
    userId: keyData.user_id || "",
    userEmail: keyData.user_email || "",
    userAlias: keyData.user?.user_alias ?? null,
    createdBy,
    createdAt: keyData.created_at ? formatKeyTimestamp(keyData.created_at) : "",
    lastUpdated: keyData.updated_at ? formatKeyTimestamp(keyData.updated_at) : "",
    lastActive: keyData.last_active ? formatKeyTimestamp(keyData.last_active) : "Never",
    expires: keyData.expires ? formatKeyTimestamp(keyData.expires) : "Never",
  };
}
