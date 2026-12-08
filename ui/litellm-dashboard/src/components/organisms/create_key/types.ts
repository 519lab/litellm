export interface CreateKeyPrefillData {
  owned_by?: "you" | "service_account" | "another_user";
  team_id?: string;
  key_alias?: string;
  models?: string[];
  key_type?: "default" | "llm_api" | "management";
}

export type KeyOwner = "you" | "service_account" | "another_user" | "agent";

export interface LoggingSetting {
  readonly callback_name?: string;
  readonly [field: string]: unknown;
}

export interface UserSummary {
  readonly user_id: string;
  readonly user_email: string;
  readonly role?: string;
}

export interface UserOption {
  readonly label: string;
  readonly value: string;
  readonly user: UserSummary;
}

export interface AgentSummary {
  readonly agent_id: string;
  readonly agent_name: string;
}

export interface ExistingKey {
  readonly team_id?: string | null;
  readonly key_alias?: string | null;
}

export type KeyFormValues = Readonly<Record<string, unknown>>;
