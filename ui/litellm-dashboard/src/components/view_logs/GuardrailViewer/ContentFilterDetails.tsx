import React from "react";
import { chip, CollapsibleSection } from "./GuardrailPrimitives";
import type { Tone } from "./guardrailEntry";

export interface ContentFilterDetection {
  type: "pattern" | "blocked_word" | "category_keyword";
  pattern_name?: string;
  // matched_text is intentionally excluded to avoid exposing sensitive content
  keyword?: string;
  category?: string;
  severity?: string;
  action: "BLOCK" | "MASK";
  description?: string;
}

const SEVERITY_TONE: Partial<Record<string, Tone>> = { high: "err", medium: "warn" };

interface ContentFilterDetailsProps {
  response: ContentFilterDetection[] | string | null | undefined;
}

interface KVProps {
  label: string;
  children?: React.ReactNode;
  mono?: boolean;
}

const KV: React.FC<KVProps> = ({ label, children, mono }) => (
  <div className="flex">
    <span className="font-medium w-1/3">{label}</span>
    <span className={mono ? "font-mono text-sm break-all" : ""}>{children}</span>
  </div>
);

const ContentFilterDetails: React.FC<ContentFilterDetailsProps> = ({ response }) => {
  // Handle case where response is a string (error message) or null
  if (!response || typeof response === "string") {
    if (typeof response === "string" && response) {
      return (
        <div className="rounded-lg border border-err/30 bg-card p-4">
          <div className="text-err">
            <h5 className="font-medium mb-2">Error</h5>
            <p className="text-sm">{response}</p>
          </div>
        </div>
      );
    }
    return null;
  }

  // Ensure response is an array
  const detections: ContentFilterDetection[] = Array.isArray(response) ? response : [];

  if (detections.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="text-muted-foreground text-sm">No detections found</div>
      </div>
    );
  }

  // Group detections by type
  const patterns = detections.filter((d) => d.type === "pattern");
  const blockedWords = detections.filter((d) => d.type === "blocked_word");
  const categoryKeywords = detections.filter((d) => d.type === "category_keyword");

  // Count actions
  const blockedCount = detections.filter((d) => d.action === "BLOCK").length;
  const maskedCount = detections.filter((d) => d.action === "MASK").length;

  // Summary stats
  const totalDetections = detections.length;

  return (
    <div className="space-y-3">
      {/* Summary Section */}
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <KV label="Total Detections:">
              <span className="font-semibold">{totalDetections}</span>
            </KV>
            <KV label="Actions:">
              <div className="flex flex-wrap gap-2">
                {blockedCount > 0 && chip(`${blockedCount} blocked`, "err")}
                {maskedCount > 0 && chip(`${maskedCount} masked`, "info")}
                {blockedCount === 0 && maskedCount === 0 && chip("passed", "ok")}
              </div>
            </KV>
          </div>
          <div className="space-y-2">
            <KV label="By Type:">
              <div className="flex flex-wrap gap-2">
                {patterns.length > 0 && chip(`${patterns.length} patterns`, "neutral")}
                {blockedWords.length > 0 && chip(`${blockedWords.length} keywords`, "neutral")}
                {categoryKeywords.length > 0 && chip(`${categoryKeywords.length} categories`, "neutral")}
              </div>
            </KV>
          </div>
        </div>
      </div>

      {/* Patterns Section */}
      {patterns.length > 0 && (
        <CollapsibleSection title="Patterns Matched" count={patterns.length} defaultOpen={true}>
          <div className="space-y-2">
            {patterns.map((detection, idx) => (
              <div key={idx} className="p-3 bg-muted/50 rounded-md">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <KV label="Pattern:">{detection.pattern_name || "unknown"}</KV>
                  </div>
                  <div className="space-y-1">
                    <KV label="Action:">{chip(detection.action, detection.action === "BLOCK" ? "err" : "info")}</KV>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Blocked Words Section */}
      {blockedWords.length > 0 && (
        <CollapsibleSection title="Blocked Words Detected" count={blockedWords.length} defaultOpen={true}>
          <div className="space-y-2">
            {blockedWords.map((detection, idx) => (
              <div key={idx} className="p-3 bg-muted/50 rounded-md">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <KV label="Keyword:" mono>
                      {detection.keyword || "unknown"}
                    </KV>
                    {detection.description && <KV label="Description:">{detection.description}</KV>}
                  </div>
                  <div className="space-y-1">
                    <KV label="Action:">{chip(detection.action, detection.action === "BLOCK" ? "err" : "info")}</KV>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Category Keywords Section */}
      {categoryKeywords.length > 0 && (
        <CollapsibleSection title="Category Keywords Detected" count={categoryKeywords.length} defaultOpen={true}>
          <div className="space-y-2">
            {categoryKeywords.map((detection, idx) => (
              <div key={idx} className="p-3 bg-muted/50 rounded-md">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <KV label="Category:">{detection.category || "unknown"}</KV>
                    <KV label="Keyword:" mono>
                      {detection.keyword || "unknown"}
                    </KV>
                    {detection.severity && (
                      <KV label="Severity:">
                        {chip(detection.severity, SEVERITY_TONE[detection.severity] ?? "neutral")}
                      </KV>
                    )}
                  </div>
                  <div className="space-y-1">
                    <KV label="Action:">{chip(detection.action, detection.action === "BLOCK" ? "err" : "info")}</KV>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Raw JSON (for debugging) */}
      <CollapsibleSection title="Raw Detection Data" defaultOpen={false}>
        <pre className="bg-muted/50 rounded-sm p-3 text-xs overflow-x-auto">{JSON.stringify(detections, null, 2)}</pre>
      </CollapsibleSection>
    </div>
  );
};

export default ContentFilterDetails;
