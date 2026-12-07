import { useState } from "react";
import type { GuardrailClassification, MatchDetail } from "./guardrailTypes";
import { Chevron, ToneChip } from "./GuardrailPrimitives";

const SUBHEADING = "mb-2 text-sm font-medium text-foreground";

function ClassificationRow({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex text-sm">
      <span className="w-1/3 font-medium text-muted-foreground">{label}:</span>
      <span className={mono ? "font-mono" : undefined}>{children}</span>
    </div>
  );
}

export function ClassificationDetails({ classification }: { classification: GuardrailClassification }) {
  return (
    <div className="mb-3 space-y-1 rounded-lg bg-muted/50 p-3">
      <h5 className={SUBHEADING}>Classification</h5>
      {classification.category && <ClassificationRow label="Category">{classification.category}</ClassificationRow>}
      {classification.article_reference && (
        <ClassificationRow label="Reference" mono>
          {classification.article_reference}
        </ClassificationRow>
      )}
      {classification.confidence != null && (
        <ClassificationRow label="Confidence">{(classification.confidence * 100).toFixed(0)}%</ClassificationRow>
      )}
      {classification.reason && <ClassificationRow label="Reason">{classification.reason}</ClassificationRow>}
    </div>
  );
}

export function MatchDetailsTable({ matchDetails }: { matchDetails: readonly MatchDetail[] }) {
  return (
    <div className="mt-3">
      <h5 className={SUBHEADING}>Match Details ({matchDetails.length})</h5>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="pr-4 pb-2 font-medium">Type</th>
              <th className="pr-4 pb-2 font-medium">Method</th>
              <th className="pr-4 pb-2 font-medium">Action</th>
              <th className="pb-2 font-medium">Detail</th>
            </tr>
          </thead>
          <tbody>
            {matchDetails.map((match, idx) => (
              <tr key={idx} className="border-b border-border/50">
                <td className="py-2 pr-4">{match.type}</td>
                <td className="py-2 pr-4">
                  <ToneChip tone="neutral" className="text-xs font-normal">
                    {match.detection_method ?? "-"}
                  </ToneChip>
                </td>
                <td className="py-2 pr-4">
                  <ToneChip tone={match.action_taken === "BLOCK" ? "err" : "info"} className="text-xs font-medium">
                    {match.action_taken ?? "-"}
                  </ToneChip>
                </td>
                <td className="py-2 font-mono text-xs break-all text-muted-foreground">
                  {match.category ? `[${match.category}] ` : ""}
                  {match.snippet ?? "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MaskedEntities({ counts }: { counts: Record<string, number> }) {
  return (
    <div className="mt-3">
      <h5 className={SUBHEADING}>Masked Entities</h5>
      <div className="flex flex-wrap gap-2">
        {Object.entries(counts).map(([entityType, count]) => (
          <ToneChip key={entityType} tone="info" className="text-xs font-medium">
            {entityType}: {count}
          </ToneChip>
        ))}
      </div>
    </div>
  );
}

export function RawGuardrailResponse({ response }: { response: unknown }) {
  const [showRaw, setShowRaw] = useState(false);
  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-border">
      <button
        type="button"
        aria-expanded={showRaw}
        className="flex w-full items-center bg-muted/50 p-3 text-left hover:bg-muted"
        onClick={() => setShowRaw(!showRaw)}
      >
        <Chevron expanded={showRaw} />
        <h5 className="ml-1 text-sm font-medium">Raw Guardrail Response</h5>
      </button>
      {showRaw && (
        <div className="border-t border-border p-3">
          <pre className="overflow-x-auto rounded-sm bg-muted/50 p-3 text-xs">{JSON.stringify(response, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
