import { ChevronRight, ExternalLink } from "lucide-react";
import type { MouseEvent } from "react";
import { SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, sidebarMenuButtonVariants } from "@/components/ui/sidebar";
import { cn } from "@/lib/cva.config";
import type { MenuItem } from "./navConfig";
import { itemHref, labelText } from "./navLookup";

interface SidebarNavItemProps {
  item: MenuItem;
  selectedKey: string;
  collapsed: boolean;
  openGroups: ReadonlySet<string>;
  onToggleGroup: (key: string) => void;
  onNavigate: (page: string) => void;
}

interface NavLeafProps {
  item: MenuItem;
  active: boolean;
  isChild: boolean;
  collapsed: boolean;
  onNavigate: (page: string) => void;
}

const isPlainLeftClick = (e: MouseEvent): boolean =>
  e.button !== 1 && ![e.metaKey, e.ctrlKey, e.shiftKey].some(Boolean);

const NavLabel = ({ item }: { item: MenuItem }) => (
  <span className="flex-1 truncate group-data-[collapsed=true]/sidebar:hidden">{item.label}</span>
);

const NavLeaf = ({ item, active, isChild, collapsed, onNavigate }: NavLeafProps) => {
  const className = cn(sidebarMenuButtonVariants({ isActive: active, size: isChild ? "sub" : "default" }));
  const title = collapsed ? labelText(item) : undefined;

  if (item.external_url) {
    return (
      <a
        href={item.external_url}
        target="_blank"
        rel="noopener noreferrer"
        title={title}
        data-active={active || undefined}
        className={className}
      >
        {item.icon}
        <NavLabel item={item} />
        <ExternalLink className="size-3.5 shrink-0 opacity-70 group-data-[collapsed=true]/sidebar:hidden" />
      </a>
    );
  }

  return (
    <a
      href={itemHref(item)}
      onClick={(e) => {
        if (!isPlainLeftClick(e)) return;
        e.preventDefault();
        onNavigate(item.page);
      }}
      title={title}
      data-active={active || undefined}
      className={className}
    >
      {item.icon}
      <NavLabel item={item} />
    </a>
  );
};

export function SidebarNavItem({
  item,
  selectedKey,
  collapsed,
  openGroups,
  onToggleGroup,
  onNavigate,
}: SidebarNavItemProps) {
  const children = item.children ?? [];
  const active = selectedKey === item.key;

  if (children.length === 0) {
    return (
      <SidebarMenuItem>
        <NavLeaf item={item} active={active} isChild={false} collapsed={collapsed} onNavigate={onNavigate} />
      </SidebarMenuItem>
    );
  }

  const open = openGroups.has(item.key);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        onClick={() => onToggleGroup(item.key)}
        title={collapsed ? labelText(item) : undefined}
      >
        {item.icon}
        <NavLabel item={item} />
        <ChevronRight
          className={cn(
            "size-4 shrink-0 transition-transform group-data-[collapsed=true]/sidebar:hidden",
            open && "rotate-90",
          )}
        />
      </SidebarMenuButton>
      {open && (
        <SidebarMenuSub>
          {children.map((child) => (
            <SidebarMenuItem key={child.key}>
              <NavLeaf
                item={child}
                active={selectedKey === child.key}
                isChild
                collapsed={collapsed}
                onNavigate={onNavigate}
              />
            </SidebarMenuItem>
          ))}
        </SidebarMenuSub>
      )}
    </SidebarMenuItem>
  );
}
