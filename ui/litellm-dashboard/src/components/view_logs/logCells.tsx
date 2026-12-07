import { CellTooltip, DateCell, MoneyCell } from "@/components/shared/table_cells";
import { cn } from "@/lib/cva.config";
import { getSpendString } from "@/utils/dataUtils";
import { getProviderLogoAndName } from "../provider_info_helpers";
import type { LogEntry } from "./columns";
import { AGENT_CALL_TYPES, MCP_CALL_TYPES } from "./constants";
import { AgentBadge, AgentIcon, LlmBadge, McpBadge, SparkleIcon, TYPE_BADGE, WrenchIcon } from "./TypeBadges";

const SLOW_REQUEST_MS = 3_000;
const VERY_SLOW_REQUEST_MS = 10_000;

const MONO = "font-mono text-xs tabular-nums";
const DASH = <span className="text-muted-foreground">-</span>;

export const durationTone = (ms: number): string => {
  if (ms >= VERY_SLOW_REQUEST_MS) return "text-err";
  if (ms >= SLOW_REQUEST_MS) return "text-warn";
  return "";
};

const isFailedLog = (row: LogEntry): boolean => String(row.metadata?.status ?? "success").toLowerCase() === "failure";

export function StatusLed({ row }: { row: LogEntry }) {
  const failed = isFailedLog(row);
  const label = failed ? "Failure" : "Success";
  return (
    <span className="flex items-center justify-center" title={label}>
      <span className={cn("led", failed ? "rotate-45 rounded-[1px] text-err" : "text-ok")} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function TimeCell({ value }: { value: string }) {
  return (
    <span className={cn(MONO, "text-muted-foreground")}>
      <DateCell value={value} />
    </span>
  );
}

export function TextCell({ value }: { value: unknown }) {
  const text = String(value || "-");
  return <CellTooltip content={text} trigger={<span className="block max-w-[15ch] truncate">{text}</span>} />;
}

export function TypeCell({ row }: { row: LogEntry }) {
  const sessionCount = row.session_total_count || 1;
  const isMcp = MCP_CALL_TYPES.includes(row.call_type);
  const isAgent = AGENT_CALL_TYPES.includes(row.call_type);
  if (isMcp) return <McpBadge />;
  if (isAgent && sessionCount <= 1) return <AgentBadge />;
  if (sessionCount <= 1) return <LlmBadge />;

  const llmCount = row.session_llm_count ?? (isAgent ? 0 : sessionCount);
  const agentCount = row.session_agent_count ?? (isAgent ? sessionCount : 0);
  const mcpCount = row.session_mcp_count ?? 0;
  const parts = [
    llmCount > 0 && `${llmCount} LLM`,
    agentCount > 0 && `${agentCount} Agent`,
    mcpCount > 0 && `${mcpCount} MCP`,
  ].filter(Boolean);

  return (
    <CellTooltip
      content={parts.join(" • ")}
      trigger={
        <span className={cn(TYPE_BADGE, "border-primary/30 bg-primary/10 text-primary")}>
          <SparkleIcon />
          <span>{sessionCount}</span>
          {agentCount > 0 && (
            <>
              <span className="opacity-50">·</span>
              <AgentIcon size={10} />
            </>
          )}
          {mcpCount > 0 && (
            <>
              <span className="opacity-50">·</span>
              <WrenchIcon />
            </>
          )}
        </span>
      }
    />
  );
}

export function CostCell({ row }: { row: LogEntry }) {
  const isSession = (row.session_total_count || 1) > 1;
  const spend = isSession && row.session_total_spend != null ? row.session_total_spend : row.spend;
  const mcpCount = row.mcp_tool_call_count || 0;
  const mcpSpend = row.mcp_tool_call_spend || 0;
  const amount = <MoneyCell value={spend} decimals={6} />;

  return (
    <div className={cn(MONO, "flex flex-col items-end")}>
      {spend ? <CellTooltip content={`$${String(spend)}`} trigger={<span>{amount}</span>} /> : amount}
      {isSession && <span className="text-[10px] text-muted-foreground">session total</span>}
      {mcpCount > 0 && mcpSpend > 0 && (
        <span className="text-[10px] text-warn">
          incl. {getSpendString(mcpSpend)} from {mcpCount} MCP
        </span>
      )}
    </div>
  );
}

function SecondsCell({ ms, tone = "" }: { ms: number; tone?: string }) {
  return (
    <CellTooltip
      content={`${ms}ms`}
      trigger={<span className={cn(MONO, "inline-block max-w-[15ch] truncate", tone)}>{(ms / 1000).toFixed(2)}</span>}
    />
  );
}

export function DurationCell({ ms }: { ms: number | null | undefined }) {
  if (ms == null) return DASH;
  return <SecondsCell ms={ms} tone={durationTone(ms)} />;
}

export const timeToFirstTokenMs = (row: LogEntry): number | null => {
  const start = row.completionStartTime;
  if (!start || start === row.endTime) return null;
  const ms = new Date(start).getTime() - new Date(row.startTime).getTime();
  return ms > 0 ? ms : null;
};

export function TtftCell({ row }: { row: LogEntry }) {
  const ms = timeToFirstTokenMs(row);
  return ms == null ? DASH : <SecondsCell ms={ms} />;
}

export function TokensCell({ row }: { row: LogEntry }) {
  return (
    <span className={MONO}>
      {String(row.total_tokens || "0")}
      <span className="ml-1 text-muted-foreground">
        ({String(row.prompt_tokens || "0")}+{String(row.completion_tokens || "0")})
      </span>
    </span>
  );
}

const logoUrl = (row: LogEntry, provider: string): string =>
  row.metadata?.mcp_tool_call_metadata?.mcp_server_logo_url || (provider ? getProviderLogoAndName(provider).logo : "");

export function ModelCell({ row }: { row: LogEntry }) {
  const provider = row.custom_llm_provider;
  const modelName = String(row.model || "");
  return (
    <div className="flex items-center gap-2">
      {provider && (
        // eslint-disable-next-line @next/next/no-img-element -- provider logos are remote and arbitrary, which a static export cannot optimize
        <img
          src={logoUrl(row, provider)}
          alt=""
          className="size-4"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      )}
      <CellTooltip
        content={modelName}
        trigger={<span className="block max-w-[15ch] truncate font-mono text-xs">{modelName}</span>}
      />
    </div>
  );
}

export function TagsCell({ tags }: { tags: Record<string, unknown> | undefined }) {
  const entries = Object.entries(tags ?? {});
  if (entries.length === 0) return DASH;
  const [[firstKey, firstValue], ...rest] = entries;
  return (
    <CellTooltip
      content={
        <div className="flex flex-col gap-1">
          {entries.map(([key, value]) => (
            <span key={key}>
              {key}: {String(value)}
            </span>
          ))}
        </div>
      }
      trigger={
        <span className="rounded-full bg-muted px-2 py-1 text-xs">
          {firstKey}: {String(firstValue)}
          {rest.length > 0 && ` +${rest.length}`}
        </span>
      }
    />
  );
}
