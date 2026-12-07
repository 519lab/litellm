import { useMemo } from "react";
import { cn } from "@/lib/cva.config";
import { buildTimeline, type RequestOutcome, type TimelineEntry } from "./guardrailEntry";
import type { GuardrailInformation } from "./guardrailTypes";
import { Dot, PlayCircle, SectionLabel, StatusCircle, ToneChip } from "./GuardrailPrimitives";

function TimelineIcon({ item }: { item: TimelineEntry }) {
  if (item.type === "guardrail") return <StatusCircle success={item.isSuccess} />;
  if (item.type === "llm") return item.skipped ? <Dot /> : <PlayCircle />;
  return <Dot />;
}

interface RequestLifecycleProps {
  entries: readonly GuardrailInformation[];
  request: RequestOutcome;
}

export default function RequestLifecycle({ entries, request }: RequestLifecycleProps) {
  const timeline = useMemo(() => buildTimeline(entries, request), [entries, request]);

  return (
    <div>
      <SectionLabel>Request Lifecycle</SectionLabel>
      <ol className="relative">
        {timeline.map((item, idx) => (
          <li key={idx} className="relative flex items-start gap-3">
            <div className="flex flex-col items-center">
              <div className="shrink-0">
                <TimelineIcon item={item} />
              </div>
              {idx < timeline.length - 1 && <div className="min-h-6 w-0.5 grow bg-border" />}
            </div>
            <div className="min-w-0 flex-1 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "text-sm",
                    item.type === "llm" && !item.skipped ? "font-medium text-primary" : "text-foreground",
                  )}
                >
                  {item.label}
                </span>
                {item.type === "guardrail" && (
                  <ToneChip tone={item.isSuccess ? "ok" : "err"} className="px-1.5 text-[10px] font-bold uppercase">
                    {item.isSuccess ? "PASSED" : "FAILED"}
                  </ToneChip>
                )}
                {item.offsetMs != null && (
                  <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                    T+{item.offsetMs}ms
                  </span>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
