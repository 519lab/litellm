export interface MatchDetail {
  type: string;
  detection_method?: string;
  action_taken?: string;
  snippet?: string;
  category?: string;
  position?: number;
}

export interface GuardrailClassification {
  category?: string;
  article_reference?: string;
  confidence?: number;
  reason?: string;
}

export type GuardrailMode = string | string[] | Record<string, unknown> | null;

export interface GuardrailInformation {
  duration: number;
  end_time: number;
  start_time: number;
  guardrail_mode: GuardrailMode;
  guardrail_name: string;
  guardrail_status: string;
  guardrail_response: unknown;
  masked_entity_count: Record<string, number>;
  guardrail_provider?: string;
  guardrail_id?: string;
  policy_template?: string;
  detection_method?: string;
  confidence_score?: number;
  classification?: GuardrailClassification;
  match_details?: MatchDetail[];
  patterns_checked?: number;
  alert_recipients?: string[];
  risk_score?: number;
}
