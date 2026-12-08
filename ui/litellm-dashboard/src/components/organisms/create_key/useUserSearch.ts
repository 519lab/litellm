import { useDebouncedCallback } from "@tanstack/react-pacer/debouncer";
import { useState } from "react";
import { DEBOUNCE_WAIT_MS } from "@/utils/debounceConstants";
import NotificationsManager from "../../molecules/notifications_manager";
import { userFilterUICall } from "../../networking";
import { UserOption, UserSummary } from "./types";

export interface UserSearch {
  readonly userOptions: UserOption[];
  readonly userSearchLoading: boolean;
  readonly handleUserSearch: (text: string) => void;
}

const toUserOption = (user: UserSummary): UserOption => ({
  label: `${user.user_email} (${user.user_id})`,
  value: user.user_id,
  user,
});

export const useUserSearch = (accessToken: string | null): UserSearch => {
  const [userOptions, setUserOptions] = useState<UserOption[]>([]);
  const [userSearchLoading, setUserSearchLoading] = useState<boolean>(false);

  const fetchUsers = async (searchText: string): Promise<void> => {
    if (!searchText) {
      setUserOptions([]);
      return;
    }

    setUserSearchLoading(true);
    try {
      const params = new URLSearchParams({ user_email: searchText });
      if (accessToken == null) {
        return;
      }
      const users: UserSummary[] = await userFilterUICall(accessToken, params);
      setUserOptions(users.map(toUserOption));
    } catch (error) {
      console.error("Error fetching users:", error);
      NotificationsManager.fromBackend("Failed to search for users");
    } finally {
      setUserSearchLoading(false);
    }
  };

  const handleUserSearch = useDebouncedCallback((text: string) => fetchUsers(text), { wait: DEBOUNCE_WAIT_MS });

  return { userOptions, userSearchLoading, handleUserSearch };
};
