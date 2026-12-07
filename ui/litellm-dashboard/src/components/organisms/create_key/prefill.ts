import { CreateKeyPrefillData, KeyOwner } from "./types";

export const selectPrefillModels = (requested: readonly string[], available: readonly string[]): string[] =>
  requested.filter((model) => available.includes(model));

export const resolvePrefillOwner = (
  ownedBy: NonNullable<CreateKeyPrefillData["owned_by"]>,
  userRole: string,
): KeyOwner => (ownedBy === "another_user" && userRole !== "Admin" ? "you" : ownedBy);
