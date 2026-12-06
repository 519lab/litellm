import type { PaletteEntry } from "@/components/CommandPalette/CommandPalette";
import { MIGRATED_PAGES, legacyPageHref, migratedHref } from "@/utils/migratedPages";
import { type MenuGroup, type MenuItem, SECTION_DISPLAY, menuGroups } from "./navConfig";

const matchesPage = (item: MenuItem, page: string): boolean => item.page === page;

const containsPage = (item: MenuItem, page: string): boolean =>
  matchesPage(item, page) || (item.children?.some((child) => matchesPage(child, page)) ?? false);

const sectionOf = (group: MenuGroup): string => SECTION_DISPLAY[group.groupLabel] ?? group.groupLabel;

const prettify = (key: string): string =>
  key
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export const labelText = (item: MenuItem): string => (typeof item.label === "string" ? item.label : prettify(item.key));

export const groupOpenKey = (groupLabel: string): string => `group:${groupLabel}`;

export const itemHref = (item: MenuItem): string =>
  item.external_url ??
  (MIGRATED_PAGES[item.page] ? migratedHref(MIGRATED_PAGES[item.page]) : legacyPageHref(item.page));

const findItem = (page: string): { group: MenuGroup; item: MenuItem; parent: MenuItem | null } | null => {
  for (const group of menuGroups) {
    for (const item of group.items) {
      if (matchesPage(item, page)) return { group, item, parent: null };
      const child = item.children?.find((c) => matchesPage(c, page));
      if (child) return { group, item: child, parent: item };
    }
  }
  return null;
};

export const findMenuItemKey = (page: string): string => findItem(page)?.item.key ?? "logs";

export const initialOpenKeys = (page: string): string[] => {
  const found = findItem(page);
  if (!found) return [];
  const group = menuGroups.find((g) => g.collapsible && g.items.some((item) => containsPage(item, page)));
  return [...(found.parent ? [found.parent.key] : []), ...(group ? [groupOpenKey(group.groupLabel)] : [])];
};

export const getBreadcrumb = (page: string): { section: string | null; title: string } => {
  const found = findItem(page);
  if (!found) return { section: null, title: prettify(page) };
  return { section: sectionOf(found.group), title: labelText(found.item) };
};

export const navEntriesForRole = (userRole: string): readonly PaletteEntry[] =>
  menuGroups
    .filter((group) => !group.roles || group.roles.includes(userRole))
    .flatMap((group) =>
      group.items
        .flatMap((item) => (item.children && item.children.length > 0 ? item.children : [item]))
        .filter((item) => !item.roles || item.roles.includes(userRole))
        .map((item) => ({
          key: item.key,
          label: labelText(item),
          section: sectionOf(group),
          href: itemHref(item),
          icon: item.icon,
          external: item.external_url !== undefined,
        })),
    );
