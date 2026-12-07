import { useDebouncedState } from "@tanstack/react-pacer/debouncer";
import { useMemo } from "react";
import { useInfiniteUsers } from "@/app/(dashboard)/hooks/users/useUsers";
import { DEBOUNCE_WAIT_MS } from "@/utils/debounceConstants";

export interface UserOption {
  value: string;
  label: string;
}

interface UserLike {
  user_id: string;
  user_alias?: string | null;
  user_email?: string | null;
}

const userLabel = (user: UserLike): string => {
  const name = user.user_alias || user.user_email;
  return name ? `${name} (${user.user_id})` : user.user_id;
};

export const toUserOptions = (pages: readonly { users: readonly UserLike[] }[]): UserOption[] => {
  const users = pages.flatMap((page) => page.users);
  const firstIndex = new Map(users.map((user, index) => [user.user_id, index] as const).reverse());
  return users
    .filter((user, index) => firstIndex.get(user.user_id) === index)
    .map((user) => ({ value: user.user_id, label: userLabel(user) }));
};

export function useUserOptions() {
  const [search, setSearch] = useDebouncedState("", { wait: DEBOUNCE_WAIT_MS });
  const query = useInfiniteUsers(50, search || undefined);
  const options = useMemo(() => toUserOptions(query.data?.pages ?? []), [query.data]);
  return {
    options,
    onSearchChange: setSearch,
    isLoading: query.isLoading,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    onLoadMore: query.fetchNextPage,
  };
}
