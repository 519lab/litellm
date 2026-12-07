import type { ReactNode } from "react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/cva.config";

export const CHART_TOOLTIP =
  "rounded-lg border border-border bg-popover p-3 font-mono text-xs text-popover-foreground shadow-lg";

interface UsagePanelProps {
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

export function UsagePanel({
  title,
  description,
  aside,
  footer,
  className,
  contentClassName,
  children,
}: UsagePanelProps) {
  return (
    <Card className={cn("glass gap-0 py-0", className)}>
      <CardHeader className="border-b border-border py-3">
        <CardTitle className="font-display text-[15px] font-semibold tracking-tight">{title}</CardTitle>
        {description && <CardDescription className="text-xs">{description}</CardDescription>}
        {aside && <CardAction className="font-mono text-[11px] text-muted-foreground">{aside}</CardAction>}
      </CardHeader>
      <CardContent className={cn("p-4", contentClassName)}>{children}</CardContent>
      {footer}
    </Card>
  );
}
