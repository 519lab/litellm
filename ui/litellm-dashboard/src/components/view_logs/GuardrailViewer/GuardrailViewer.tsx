import { useMemo } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import CompliancePanel from "./CompliancePanel";
import EvaluationCard from "./EvaluationCard";
import { isEntrySuccess, parseRequestTime } from "./guardrailEntry";
import type { GuardrailInformation } from "./guardrailTypes";
import { SectionLabel, ShieldBadge, ToneChip } from "./GuardrailPrimitives";
import RequestLifecycle from "./RequestLifecycle";

interface GuardrailViewerProps {
  data: GuardrailInformation | GuardrailInformation[];
  accessToken?: string | null;
  logEntry?: {
    request_id: string;
    user?: string;
    model?: string;
    startTime?: string;
    endTime?: string;
    metadata?: Record<string, any>;
  };
}

const exportComplianceLog = (entries: readonly GuardrailInformation[]) => {
  const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `guardrail-compliance-log-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
};

const toEntries = (data: GuardrailViewerProps["data"]): GuardrailInformation[] => {
  if (Array.isArray(data)) return data.filter((entry): entry is GuardrailInformation => Boolean(entry));
  return data ? [data] : [];
};

const GuardrailViewer = ({ data, accessToken, logEntry }: GuardrailViewerProps) => {
  const entries = useMemo(() => toEntries(data), [data]);
  const request = useMemo(
    () => ({ endTime: parseRequestTime(logEntry?.endTime), failed: logEntry?.metadata?.status === "failure" }),
    [logEntry?.endTime, logEntry?.metadata?.status],
  );
  if (entries.length === 0) return null;

  const passedCount = entries.filter(isEntrySuccess).length;
  const allPassed = passedCount === entries.length;
  const totalOverheadMs = Math.round(entries.reduce((sum, entry) => sum + (entry.duration ?? 0), 0) * 1000);

  return (
    <div className="mb-6 w-full max-w-full overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-4">
        <div className="flex items-center gap-4">
          <ShieldBadge />
          <div>
            <h3 className="font-display text-lg font-semibold text-foreground">Guardrails &amp; Policy Compliance</h3>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                {entries.length} guardrail{entries.length !== 1 ? "s" : ""} evaluated
              </span>
              <span className="text-border">|</span>
              <ToneChip tone={allPassed ? "ok" : "err"} className="rounded-full text-xs">
                {passedCount} Passed
              </ToneChip>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="font-mono text-sm font-medium text-foreground tabular-nums">
            Total: {totalOverheadMs}ms overhead
          </div>
          <Button variant="outline" onClick={() => exportComplianceLog(entries)}>
            <Download />
            Export Compliance Log
          </Button>
        </div>
      </div>

      {accessToken && logEntry && (
        <div className="border-b border-border px-6 py-4">
          <CompliancePanel accessToken={accessToken} logEntry={logEntry} />
        </div>
      )}

      <div className="border-b border-border px-6 py-5">
        <RequestLifecycle entries={entries} request={request} />
      </div>

      <div className="px-6 py-5">
        <SectionLabel>Evaluation Details</SectionLabel>
        <div className="space-y-3">
          {entries.map((entry, index) => (
            <EvaluationCard key={`${entry.guardrail_name ?? "guardrail"}-${index}`} entry={entry} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default GuardrailViewer;
