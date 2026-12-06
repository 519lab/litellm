import React, { useMemo, useState } from "react";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { useCurrentUser } from "@/app/(dashboard)/hooks/users/useCurrentUser";
import type { Team } from "@/components/key_team_helpers/key_list";
import type { Organization } from "@/components/networking";
import { all_admin_roles, internalUserRoles } from "@/utils/roles";
import { usePriorPeriodTotals } from "../hooks/usePriorPeriodTotals";
import { useTagOptions } from "../hooks/useTagOptions";
import { useUsageSpendData } from "../hooks/useUsageSpendData";
import { useUserOptions } from "../hooks/useUserOptions";
import { EntityUsagePanels } from "./EntityUsagePanels";
import { GlobalUsagePanel } from "./GlobalUsage/GlobalUsagePanel";
import { PaginationProgressBanner } from "./PaginationProgressBanner";
import { usageStatStripStatus } from "./UsageStatStrip/UsageStatStrip";
import { type DateRange, UsageToolbar } from "./UsageToolbar/UsageToolbar";
import type { UsageOption } from "./UsageViewSelect/UsageViewSelect";

interface UsagePageProps {
  teams: Team[];
  organizations: Organization[];
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const UsagePage: React.FC<UsagePageProps> = ({ teams, organizations }) => {
  const { accessToken, userRole, userId } = useAuthorized();
  const { data: currentUser } = useCurrentUser();
  const isAdmin = all_admin_roles.includes(userRole || "");
  const canViewTagUsage = isAdmin || internalUserRoles.includes(userRole || "");

  const [dateValue, setDateValue] = useState<DateRange>(() => ({
    from: new Date(Date.now() - WEEK_MS),
    to: new Date(),
  }));
  const [usageView, setUsageView] = useState<UsageOption>("global");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const startTime = useMemo(() => (dateValue.from ? new Date(dateValue.from) : null), [dateValue.from]);
  const endTime = useMemo(() => (dateValue.to ? new Date(dateValue.to) : null), [dateValue.to]);
  const effectiveUserId = usageView === "my-usage" || !isAdmin ? userId || null : selectedUserId;

  const users = useUserOptions();
  const tags = useTagOptions(accessToken, startTime, endTime);
  const spendQuery = { accessToken, startTime, endTime, userId: effectiveUserId };
  const spend = useUsageSpendData(spendQuery);
  const previous = usePriorPeriodTotals({ ...spendQuery, enabled: spend.isComparable && !spend.loading });
  const { paginated } = spend;

  return (
    <div className="w-full p-8 relative">
      <UsageToolbar
        view={{ value: usageView, onChange: setUsageView, isAdmin, canViewTagUsage }}
        userFilter={
          isAdmin && usageView === "global"
            ? {
                value: selectedUserId,
                onChange: setSelectedUserId,
                options: users.options,
                onSearchChange: users.onSearchChange,
                isLoading: users.isLoading,
                hasNextPage: users.hasNextPage,
                isFetchingNextPage: users.isFetchingNextPage,
                onLoadMore: users.onLoadMore,
              }
            : null
        }
        dateRange={dateValue}
        onDateRangeChange={setDateValue}
      />
      <PaginationProgressBanner
        isFetchingMore={paginated.isFetchingMore}
        cancelled={paginated.cancelled}
        progress={paginated.progress}
        onCancel={paginated.cancel}
      />
      {(usageView === "global" || usageView === "my-usage") && (
        <GlobalUsagePanel
          accessToken={accessToken}
          data={spend.data}
          loading={spend.loading}
          isReloading={spend.isReloading}
          status={usageStatStripStatus(spend.loading, spend.error)}
          previous={previous}
          maxBudget={currentUser?.max_budget ?? null}
          dateValue={dateValue}
          teams={teams}
          onRetry={spend.reload}
        />
      )}
      <EntityUsagePanels
        view={usageView}
        accessToken={accessToken}
        userRole={userRole}
        dateValue={dateValue}
        teams={teams}
        organizations={organizations}
        tags={tags}
        userOptions={users.options}
      />
    </div>
  );
};

export default UsagePage;
