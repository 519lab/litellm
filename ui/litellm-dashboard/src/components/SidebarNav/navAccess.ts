import type { MenuItem } from "./navConfig";

export interface NavAccess {
  userRole: string;
  isAdmin: boolean;
  isOrgAdmin: boolean;
  isTeamAdmin: boolean;
  enabledPagesInternalUsers?: string[] | null;
  enableProjectsUI?: boolean;
  disableAgentsForInternalUsers?: boolean;
  allowAgentsForTeamAdmins?: boolean;
  disableVectorStoresForInternalUsers?: boolean;
  allowVectorStoresForTeamAdmins?: boolean;
}

interface InternalUserSwitch {
  disabled?: boolean;
  allowTeamAdmins?: boolean;
}

const switchFor = (key: string, access: NavAccess): InternalUserSwitch | null => {
  if (key === "agents")
    return { disabled: access.disableAgentsForInternalUsers, allowTeamAdmins: access.allowAgentsForTeamAdmins };
  if (key === "vector-stores")
    return {
      disabled: access.disableVectorStoresForInternalUsers,
      allowTeamAdmins: access.allowVectorStoresForTeamAdmins,
    };
  return null;
};

const hiddenBySwitch = (item: MenuItem, access: NavAccess): boolean => {
  const toggle = switchFor(item.key, access);
  if (!toggle?.disabled || access.isAdmin) return false;
  return !(toggle.allowTeamAdmins && access.isTeamAdmin);
};

const allowedByPageList = (item: MenuItem, enabledPages: string[]): boolean =>
  enabledPages.includes(item.page) || (item.children?.some((child) => enabledPages.includes(child.page)) ?? false);

const isVisible = (item: MenuItem, access: NavAccess): boolean => {
  const pageList = access.isAdmin ? null : access.enabledPagesInternalUsers ?? null;
  if (item.key === "organizations" || item.key === "users") {
    const hasRoleAccess = !item.roles || item.roles.includes(access.userRole) || access.isOrgAdmin;
    if (!hasRoleAccess) return false;
    return pageList ? pageList.includes(item.page) : true;
  }
  if (item.key === "projects" && !access.enableProjectsUI) return false;
  if (hiddenBySwitch(item, access)) return false;
  if (item.roles && !item.roles.includes(access.userRole)) return false;
  return pageList ? allowedByPageList(item, pageList) : true;
};

export const visibleItems = (items: MenuItem[], access: NavAccess): MenuItem[] =>
  items
    .map((item) => ({ ...item, children: item.children ? visibleItems(item.children, access) : undefined }))
    .filter((item) => isVisible(item, access));
