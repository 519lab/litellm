import { useOrganizations } from "@/app/(dashboard)/hooks/organizations/useOrganizations";
import { useTeams } from "@/app/(dashboard)/hooks/teams/useTeams";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { useHealthReadinessDetails } from "@/app/(dashboard)/hooks/healthReadiness/useHealthReadinessDetails";
import { useLogout } from "@/app/(dashboard)/hooks/useLogout";
import { getProxyBaseUrl } from "@/components/networking";
import { useTheme } from "@/contexts/ThemeContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sidebar,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cva.config";
import { isAdminRole, isUserTeamAdminForAnyTeam } from "../utils/roles";
import type { Organization } from "./networking";
import SidebarAccountMenu from "./SidebarAccountMenu/SidebarAccountMenu";
import SidebarUsageCard from "./SidebarUsageCard";
import { menuGroups } from "./SidebarNav/navConfig";
import { findMenuItemKey, groupOpenKey, initialOpenKeys } from "./SidebarNav/navLookup";
import { visibleItems } from "./SidebarNav/navAccess";
import { SidebarBrand } from "./SidebarNav/SidebarBrand";
import { SidebarNavItem } from "./SidebarNav/SidebarNavItem";

interface SidebarProps {
  setPage: (page: string) => void;
  defaultSelectedKey: string;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  enabledPagesInternalUsers?: string[] | null;
  enableProjectsUI?: boolean;
  disableAgentsForInternalUsers?: boolean;
  allowAgentsForTeamAdmins?: boolean;
  disableVectorStoresForInternalUsers?: boolean;
  allowVectorStoresForTeamAdmins?: boolean;
}

const toggled = (set: ReadonlySet<string>, key: string): Set<string> => {
  const next = new Set(set);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
};

const Sidebar_: React.FC<SidebarProps> = ({
  setPage,
  defaultSelectedKey,
  collapsed = false,
  onToggleCollapsed,
  ...accessFlags
}) => {
  const { userId, accessToken, userRole } = useAuthorized();
  const { data: organizations } = useOrganizations();
  const { data: teams } = useTeams();
  const { logoUrl } = useTheme();
  const { data: healthData } = useHealthReadinessDetails(accessToken);
  const logout = useLogout(accessToken);

  const baseUrl = getProxyBaseUrl();
  const selectedKey = findMenuItemKey(defaultSelectedKey);

  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set(initialOpenKeys(defaultSelectedKey)));

  const [prevSelectedKey, setPrevSelectedKey] = useState(defaultSelectedKey);
  if (defaultSelectedKey !== prevSelectedKey) {
    setPrevSelectedKey(defaultSelectedKey);
    const missing = initialOpenKeys(defaultSelectedKey).filter((k) => !openGroups.has(k));
    if (missing.length > 0) {
      setOpenGroups((prev) => new Set([...prev, ...missing]));
    }
  }

  const isOrgAdmin = useMemo(() => {
    if (!userId || !organizations) return false;
    return organizations.some((org: Organization) =>
      org.members?.some((member) => member.user_id === userId && member.user_role === "org_admin"),
    );
  }, [userId, organizations]);

  const isTeamAdmin = useMemo(() => isUserTeamAdminForAnyTeam(teams ?? null, userId ?? ""), [teams, userId]);

  const access = { ...accessFlags, userRole, isAdmin: isAdminRole(userRole), isOrgAdmin, isTeamAdmin };
  const visibleGroups = menuGroups
    .filter((group) => !group.roles || group.roles.includes(userRole))
    .map((group) => ({ ...group, items: visibleItems(group.items, access) }))
    .filter((group) => group.items.length > 0);

  const toggleGroup = (key: string) => {
    if (collapsed) {
      onToggleCollapsed?.();
      setOpenGroups((prev) => new Set(prev).add(key));
      return;
    }
    setOpenGroups((prev) => toggled(prev, key));
  };

  return (
    <Sidebar collapsed={collapsed}>
      <SidebarBrand
        homeHref={baseUrl || "/"}
        logoSrc={logoUrl || `${baseUrl}/get_image`}
        version={healthData?.litellm_version}
        collapsed={collapsed}
        onToggleCollapsed={onToggleCollapsed}
      />

      <ScrollArea className="min-h-0 flex-1">
        <nav className="flex flex-col gap-0.5 px-2.5 pb-3">
          {visibleGroups.map((group, gi) => {
            const groupKey = groupOpenKey(group.groupLabel);
            const open = !group.collapsible || collapsed || openGroups.has(groupKey);
            return (
              <SidebarGroup key={group.groupLabel}>
                {gi > 0 && <SidebarSeparator className="hidden group-data-[collapsed=true]/sidebar:block" />}
                {group.collapsible ? (
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`sidebar-group-${groupKey}`}
                    onClick={() => toggleGroup(groupKey)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-md px-2 pt-3 pb-1.5 font-mono text-[10.5px] font-medium tracking-[0.14em] text-muted-foreground uppercase outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsed=true]/sidebar:hidden"
                  >
                    <span>{group.groupLabel}</span>
                    <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
                  </button>
                ) : (
                  <SidebarGroupLabel>{group.groupLabel}</SidebarGroupLabel>
                )}
                {open && (
                  <SidebarMenu id={`sidebar-group-${groupKey}`}>
                    {group.items.map((item) => (
                      <SidebarNavItem
                        key={item.key}
                        item={item}
                        selectedKey={selectedKey}
                        collapsed={collapsed}
                        openGroups={openGroups}
                        onToggleGroup={toggleGroup}
                        onNavigate={setPage}
                      />
                    ))}
                  </SidebarMenu>
                )}
              </SidebarGroup>
            );
          })}
        </nav>
      </ScrollArea>

      <SidebarFooter>
        {isAdminRole(userRole) && (
          <SidebarUsageCard
            accessToken={accessToken}
            collapsed={collapsed}
            onExpandRail={() => onToggleCollapsed?.()}
          />
        )}
        <SidebarAccountMenu onLogout={logout} collapsed={collapsed} />
      </SidebarFooter>
    </Sidebar>
  );
};

export default Sidebar_;
