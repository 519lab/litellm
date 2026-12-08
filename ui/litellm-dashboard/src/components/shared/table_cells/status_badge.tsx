"use client";

import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cva.config";

import { CellTooltip } from "./cell_tooltip";

export type StatusTone = "success" | "error" | "warning" | "neutral" | "info";

const TONE_CLASS: Record<StatusTone, string> = {
  success: "border-ok/30 bg-ok/10 text-ok",
  error: "border-err/30 bg-err/10 text-err",
  warning: "border-warn/30 bg-warn/10 text-warn",
  neutral: "border-border bg-muted text-muted-foreground",
  info: "border-info/30 bg-info/10 text-info",
};

interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  tooltip?: React.ReactNode;
  dataTestId?: string;
}

export function StatusBadge({ tone, label, tooltip, dataTestId }: StatusBadgeProps) {
  const badge = (
    <Badge variant="outline" data-testid={dataTestId} className={cn("whitespace-nowrap font-normal", TONE_CLASS[tone])}>
      {label}
    </Badge>
  );

  if (!tooltip) {
    return badge;
  }
  return <CellTooltip content={tooltip} trigger={badge} />;
}
