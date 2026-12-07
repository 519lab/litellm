import React, { useState, useEffect } from "react";
import {
  checkEuAiActCompliance,
  checkGdprCompliance,
  ComplianceResponse,
  ComplianceCheckRequest,
} from "@/components/networking";
import { Chevron, SectionLabel, StatusCircle, ToneChip } from "./GuardrailPrimitives";

interface CompliancePanelProps {
  accessToken: string | null;
  logEntry: {
    request_id: string;
    user?: string;
    model?: string;
    startTime?: string;
    metadata?: Record<string, any>;
  };
}

function Spinner() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="animate-spin text-primary">
      <circle cx="8" cy="8" r="6" className="stroke-border" strokeWidth="2" />
      <path d="M8 2a6 6 0 0 1 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

interface ComplianceCardProps {
  title: string;
  data: ComplianceResponse | null;
  loading: boolean;
  error: string | null;
}

function ComplianceStatusIcon({ data, loading, error }: Omit<ComplianceCardProps, "title">) {
  if (loading) return <Spinner />;
  if (error) {
    return (
      <span className="text-sm text-muted-foreground" title={error}>
        --
      </span>
    );
  }
  return <StatusCircle success={Boolean(data?.compliant)} size={16} />;
}

function ComplianceCard({ title, data, loading, error }: ComplianceCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-lg border border-border bg-card">
      <button
        type="button"
        aria-expanded={expanded}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-muted/50"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="flex items-center gap-2">
          <ComplianceStatusIcon data={data} loading={loading} error={error} />
          <span className="text-sm font-medium text-foreground">{title}</span>
        </span>
        <span className="flex items-center gap-2">
          {!loading && !error && data && (
            <ToneChip tone={data.compliant ? "ok" : "err"} className="uppercase">
              {data.compliant ? "COMPLIANT" : "NON-COMPLIANT"}
            </ToneChip>
          )}
          {error && (
            <ToneChip tone="neutral" className="font-medium">
              UNAVAILABLE
            </ToneChip>
          )}
          <Chevron expanded={expanded} />
        </span>
      </button>

      {expanded && (
        <div className="border-t border-border px-4 py-3">
          {loading && <p className="text-sm text-muted-foreground">Checking compliance...</p>}
          {error && <p className="text-sm text-err">{error}</p>}
          {data && (
            <div className="space-y-2">
              {data.checks.map((check, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <div className="mt-0.5 shrink-0">
                    <StatusCircle success={check.passed} size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground">{check.check_name}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">{check.article}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{check.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const CompliancePanel: React.FC<CompliancePanelProps> = ({ accessToken, logEntry }) => {
  const [euAiActData, setEuAiActData] = useState<ComplianceResponse | null>(null);
  const [gdprData, setGdprData] = useState<ComplianceResponse | null>(null);
  const [euAiActLoading, setEuAiActLoading] = useState(false);
  const [gdprLoading, setGdprLoading] = useState(false);
  const [euAiActError, setEuAiActError] = useState<string | null>(null);
  const [gdprError, setGdprError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !logEntry.request_id) return;

    const payload: ComplianceCheckRequest = {
      request_id: logEntry.request_id,
      user_id: logEntry.user,
      model: logEntry.model,
      timestamp: logEntry.startTime,
      guardrail_information: logEntry.metadata?.guardrail_information,
    };

    setEuAiActLoading(true);
    setEuAiActError(null);
    checkEuAiActCompliance(accessToken, payload)
      .then(setEuAiActData)
      .catch((err) => setEuAiActError(err.message || "Failed to check EU AI Act compliance"))
      .finally(() => setEuAiActLoading(false));

    setGdprLoading(true);
    setGdprError(null);
    checkGdprCompliance(accessToken, payload)
      .then(setGdprData)
      .catch((err) => setGdprError(err.message || "Failed to check GDPR compliance"))
      .finally(() => setGdprLoading(false));
  }, [accessToken, logEntry]);

  return (
    <div>
      <SectionLabel>Regulatory Compliance</SectionLabel>
      <div className="space-y-3">
        <ComplianceCard title="EU AI Act" data={euAiActData} loading={euAiActLoading} error={euAiActError} />
        <ComplianceCard title="GDPR" data={gdprData} loading={gdprLoading} error={gdprError} />
      </div>
    </div>
  );
};

export default CompliancePanel;
