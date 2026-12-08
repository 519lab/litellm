import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SidebarHeader } from "@/components/ui/sidebar";

interface SidebarBrandProps {
  homeHref: string;
  logoSrc: string;
  version?: string;
  collapsed: boolean;
  onToggleCollapsed?: () => void;
}

export function SidebarBrand({ homeHref, logoSrc, version, collapsed, onToggleCollapsed }: SidebarBrandProps) {
  return (
    <SidebarHeader className="h-14 justify-center border-b border-sidebar-border group-data-[collapsed=true]/sidebar:h-auto">
      <div className="flex items-center justify-between gap-2 group-data-[collapsed=true]/sidebar:flex-col">
        <div className="flex min-w-0 items-center gap-2">
          <Link href={homeHref} className="flex min-w-0 items-center" aria-label="LiteLLM home">
            <img
              src={logoSrc}
              alt="LiteLLM"
              className="h-7 w-auto max-w-[132px] object-contain group-data-[collapsed=true]/sidebar:w-7"
            />
          </Link>
          {version && (
            <span className="rounded-sm border border-sidebar-border px-1.5 py-px font-mono text-[10px] text-muted-foreground group-data-[collapsed=true]/sidebar:hidden">
              v{version}
            </span>
          )}
        </div>
        {onToggleCollapsed && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex-none text-muted-foreground"
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        )}
      </div>
    </SidebarHeader>
  );
}
