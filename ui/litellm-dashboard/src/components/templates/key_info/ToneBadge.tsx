import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cva.config";
import type { ReactNode } from "react";

export type Tone = "neutral" | "info" | "primary" | "ok" | "warn";

const TONE_CLASS: Readonly<Record<Tone, string>> = {
  neutral: "border-border bg-muted text-muted-foreground",
  info: "border-info/30 bg-info/10 text-info",
  primary: "border-primary/30 bg-primary/10 text-primary",
  ok: "border-ok/30 bg-ok/10 text-ok",
  warn: "border-warn/30 bg-warn/10 text-warn",
};

export function ToneBadge({ tone, children }: { readonly tone: Tone; readonly children: ReactNode }) {
  return (
    <Badge variant="outline" className={cn("font-normal", TONE_CLASS[tone])}>
      {children}
    </Badge>
  );
}
