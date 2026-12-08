import { useState } from "react";
import BedrockGuardrailDetails, { type BedrockGuardrailResponse } from "./BedrockGuardrailDetails";
import ContentFilterDetails from "./ContentFilterDetails";
import PresidioDetectedEntities from "./PresidioDetectedEntities";
import {
  formatDurationMs,
  formatMode,
  getDisplayName,
  getRiskScore,
  getTotalMasked,
  isEntrySuccess,
  matchCountLabel,
  riskTone,
} from "./guardrailEntry";
import type { GuardrailInformation } from "./guardrailTypes";
import { Chevron, StatusCircle, ToneChip } from "./GuardrailPrimitives";
import { ClassificationDetails, MaskedEntities, MatchDetailsTable, RawGuardrailResponse } from "./EvaluationSections";

const PROVIDERS_WITH_CUSTOM_RENDERERS = new Set(["presidio", "bedrock", "litellm_content_filter"]);

const isBedrockResponse = (provider: string, response: unknown): response is BedrockGuardrailResponse =>
  provider === "bedrock" && response !== null && typeof response === "object" && !Array.isArray(response);

function ProviderDetails({ entry }: { entry: GuardrailInformation }) {
  const provider = entry.guardrail_provider ?? "presidio";
  const response = entry.guardrail_response;

  if (provider === "presidio") {
    return Array.isArray(response) && response.length > 0 ? (
      <div className="mt-3">
        <PresidioDetectedEntities entities={response} />
      </div>
    ) : null;
  }
  if (isBedrockResponse(provider, response)) {
    return (
      <div className="mt-3">
        <BedrockGuardrailDetails response={response} />
      </div>
    );
  }
  if (!response) return null;
  if (provider === "litellm_content_filter" && (typeof response === "string" || Array.isArray(response))) {
    return (
      <div className="mt-3">
        <ContentFilterDetails response={response} />
      </div>
    );
  }
  return PROVIDERS_WITH_CUSTOM_RENDERERS.has(provider) ? null : <RawGuardrailResponse response={response} />;
}

function EvaluationBadges({ entry }: { entry: GuardrailInformation }) {
  const success = isEntrySuccess(entry);
  const totalMasked = getTotalMasked(entry);
  const matchCount = matchCountLabel(entry);
  const riskScore = getRiskScore(entry);

  return (
    <>
      <ToneChip tone="info" className="uppercase">
        {formatMode(entry.guardrail_mode)}
      </ToneChip>
      <ToneChip tone={success ? "ok" : "err"} className="uppercase">
        {success ? "PASSED" : "FAILED"}
      </ToneChip>
      {matchCount && (
        <ToneChip tone={totalMasked === 0 ? "ok" : "warn"} className="font-medium">
          {matchCount}
        </ToneChip>
      )}
      {entry.confidence_score != null && (
        <ToneChip tone="neutral" className="font-medium">
          {(entry.confidence_score * 100).toFixed(0)}% conf
        </ToneChip>
      )}
      {riskScore != null && (
        <ToneChip tone={riskTone(riskScore)}>
          <span title={`Risk score: ${riskScore}/10`}>Risk {riskScore}/10</span>
        </ToneChip>
      )}
    </>
  );
}

export default function EvaluationCard({ entry }: { entry: GuardrailInformation }) {
  const [expanded, setExpanded] = useState(false);
  const totalMasked = getTotalMasked(entry);

  return (
    <div className="rounded-lg border border-border bg-card">
      <button
        type="button"
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="shrink-0">
          <StatusCircle success={isEntrySuccess(entry)} />
        </span>
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="truncate text-sm font-semibold text-foreground">{getDisplayName(entry)}</span>
          <EvaluationBadges entry={entry} />
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            {formatDurationMs(entry.duration)}
          </span>
          {entry.detection_method && (
            <ToneChip tone="neutral" className="font-medium">
              {entry.detection_method.split(",")[0].trim()}
            </ToneChip>
          )}
          <Chevron expanded={expanded} />
        </span>
      </button>

      {expanded && (
        <div className="border-t border-border px-4 py-3">
          {entry.classification && <ClassificationDetails classification={entry.classification} />}
          {entry.match_details && entry.match_details.length > 0 && (
            <MatchDetailsTable matchDetails={entry.match_details} />
          )}
          {totalMasked > 0 && <MaskedEntities counts={entry.masked_entity_count} />}
          <ProviderDetails entry={entry} />
        </div>
      )}
    </div>
  );
}
