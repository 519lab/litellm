import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cva.config";
import type { Tone } from "./guardrailEntry";

const TONE: Record<Tone, string> = {
  ok: "border-ok/30 bg-ok/10 text-ok",
  warn: "border-warn/30 bg-warn/10 text-warn",
  err: "border-err/30 bg-err/10 text-err",
  info: "border-primary/30 bg-primary/10 text-primary",
  neutral: "border-border bg-muted text-muted-foreground",
};

export function ToneChip({ tone, className, children }: { tone: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={cn("shrink-0 rounded-sm border px-2 py-0.5 text-[11px] font-semibold", TONE[tone], className)}>
      {children}
    </span>
  );
}

export const chip = (text: ReactNode, tone: Tone = "neutral") => (
  <ToneChip tone={tone} className="inline-block rounded-md px-2 py-1 text-xs font-medium">
    {text}
  </ToneChip>
);

interface CollapsibleSectionProps {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  right?: ReactNode;
  children?: ReactNode;
}

export function CollapsibleSection({ title, count, defaultOpen = true, right, children }: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="flex items-center justify-between bg-muted/50 hover:bg-muted">
        <button
          type="button"
          aria-expanded={open}
          className="flex flex-1 items-center p-3 text-left"
          onClick={() => setOpen((value) => !value)}
        >
          <svg
            className={cn("mr-2 size-5 transition-transform", open && "rotate-90")}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <h5 className="font-medium">
            {title} {typeof count === "number" && <span className="font-normal text-muted-foreground">({count})</span>}
          </h5>
        </button>
        {right && <div className="pr-3">{right}</div>}
      </div>
      {open && <div className="border-t border-border p-3">{children}</div>}
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h4 className="eyebrow mb-4 text-muted-foreground">{children}</h4>;
}

export function StatusCircle({ success, size = 22 }: { success: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" fill="none" className={success ? "text-ok" : "text-err"}>
      <circle cx="11" cy="11" r="10" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.1" />
      {success ? (
        <path d="M7 11l3 3 5-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M8 8l6 6M14 8l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function PlayCircle() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className="text-primary">
      <circle cx="11" cy="11" r="10" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.1" />
      <path d="M9 7.5l6 3.5-6 3.5V7.5z" fill="currentColor" />
    </svg>
  );
}

export function Dot() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className="text-muted-foreground">
      <circle cx="11" cy="11" r="5" fill="currentColor" />
    </svg>
  );
}

export function Chevron({ expanded }: { expanded: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      className={cn("text-muted-foreground transition-transform", expanded && "rotate-180")}
    >
      <path d="M6 8l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ShieldBadge() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="shrink-0 text-primary">
      <circle cx="20" cy="20" r="20" fill="currentColor" fillOpacity="0.12" />
      <path
        d="M20 10l8 4v6c0 5.25-3.4 10.15-8 11.5C15.4 30.15 12 25.25 12 20v-6l8-4z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M16 20l3 3 5-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
