import { IdCell } from "@/components/shared/table_cells";
import type { ColumnDef } from "@tanstack/react-table";
import { TableHeaderSortDropdown } from "../common_components/TableHeaderSortDropdown/TableHeaderSortDropdown";
import {
  CostCell,
  DurationCell,
  ModelCell,
  StatusLed,
  TagsCell,
  TextCell,
  TimeCell,
  TokensCell,
  TtftCell,
  TypeCell,
} from "./logCells";
import { ReplayButton } from "./ReplayButton";

/** API sort field mapping for /spend/logs/ui endpoint */
export const LOGS_SORT_FIELD_MAP = {
  startTime: "startTime",
  spend: "spend",
  total_tokens: "total_tokens",
  request_duration_ms: "request_duration_ms",
  model: "model",
  ttft_ms: "ttft_ms",
} as const;

export type LogsSortField = keyof typeof LOGS_SORT_FIELD_MAP;

export interface LogsSortProps {
  sortBy: LogsSortField;
  sortOrder: "asc" | "desc";
  onSortChange: (sortBy: LogsSortField, sortOrder: "asc" | "desc") => void;
}

export type LogEntry = {
  request_id: string;
  api_key: string;
  team_id: string;
  model: string;
  model_id: string;
  api_base?: string;
  call_type: string;
  spend: number;
  total_tokens: number;
  prompt_tokens: number;
  completion_tokens: number;
  startTime: string;
  endTime: string;
  user?: string;
  end_user?: string;
  custom_llm_provider?: string;
  metadata?: Record<string, any>;
  cache_hit: string;
  cache_key?: string;
  request_tags?: Record<string, any>;
  requester_ip_address?: string;
  messages: string | any[] | Record<string, any>;
  response: string | any[] | Record<string, any>;
  proxy_server_request?: string | any[] | Record<string, any>;
  session_id?: string;
  status?: string;
  completionStartTime?: string;
  request_duration_ms?: number;
  session_total_count?: number;
  session_total_spend?: number;
  mcp_tool_call_count?: number;
  mcp_tool_call_spend?: number;
  session_llm_count?: number;
  session_mcp_count?: number;
  session_agent_count?: number;
  onKeyHashClick?: (keyHash: string) => void;
  onSessionClick?: (sessionId: string) => void;
};

const SortableHeader = ({
  label,
  field,
  sortBy,
  sortOrder,
  onSortChange,
}: {
  label: string;
  field: LogsSortField;
  sortBy: LogsSortField;
  sortOrder: "asc" | "desc";
  onSortChange: (sortBy: LogsSortField, sortOrder: "asc" | "desc") => void;
}) => (
  <div className="flex items-center gap-1">
    <span>{label}</span>
    <TableHeaderSortDropdown
      sortState={sortBy === field ? sortOrder : false}
      onSortChange={(newState) => {
        if (newState === false) {
          onSortChange("startTime", "desc");
        } else {
          onSortChange(field, newState);
        }
      }}
    />
  </div>
);

const headerFor = (label: string, field: LogsSortField, sortProps?: LogsSortProps) =>
  sortProps
    ? () => (
        <SortableHeader
          label={label}
          field={field}
          sortBy={sortProps.sortBy}
          sortOrder={sortProps.sortOrder}
          onSortChange={sortProps.onSortChange}
        />
      )
    : label;

const textColumn = (id: string, header: string, accessorKey: string, size: number): ColumnDef<LogEntry> => ({
  header,
  id,
  accessorKey,
  meta: { label: header },
  size,
  cell: (info) => <TextCell value={info.getValue()} />,
});

export const createColumns = (sortProps?: LogsSortProps): ColumnDef<LogEntry>[] => [
  {
    header: () => <span className="sr-only">Status</span>,
    id: "status",
    accessorKey: "metadata.status",
    meta: { label: "Status" },
    size: 44,
    cell: ({ row }) => <StatusLed row={row.original} />,
  },
  {
    header: headerFor("Time", "startTime", sortProps),
    id: "startTime",
    accessorKey: "startTime",
    meta: { label: "Time" },
    size: 200,
    cell: ({ row }) => <TimeCell value={row.original.startTime} />,
  },
  {
    header: "Type",
    id: "type",
    meta: { label: "Type" },
    size: 90,
    cell: ({ row }) => <TypeCell row={row.original} />,
  },
  {
    header: "Session ID",
    id: "session_id",
    accessorKey: "session_id",
    meta: { label: "Session ID" },
    size: 120,
    cell: ({ row }) => <IdCell value={row.original.session_id} onClick={row.original.onSessionClick} />,
  },
  {
    header: "Request ID",
    id: "request_id",
    accessorKey: "request_id",
    meta: { label: "Request ID" },
    size: 300,
    cell: ({ row }) => <IdCell value={row.original.request_id} variant="plain" className="max-w-[38ch]" />,
  },
  {
    header: headerFor("Cost", "spend", sortProps),
    id: "spend",
    accessorKey: "spend",
    size: 110,
    meta: { numeric: true, label: "Cost" },
    cell: ({ row }) => <CostCell row={row.original} />,
  },
  {
    header: headerFor("Duration (s)", "request_duration_ms", sortProps),
    id: "request_duration_ms",
    accessorKey: "request_duration_ms",
    meta: { numeric: true, label: "Duration (s)" },
    cell: ({ row }) => <DurationCell ms={row.original.request_duration_ms} />,
  },
  {
    header: headerFor("TTFT (s)", "ttft_ms", sortProps),
    id: "ttft",
    accessorKey: "completionStartTime",
    meta: { numeric: true, label: "TTFT (s)" },
    cell: ({ row }) => <TtftCell row={row.original} />,
  },
  textColumn("team_name", "Team Name", "metadata.user_api_key_team_alias", 150),
  {
    header: "Key Hash",
    id: "key_hash",
    accessorKey: "metadata.user_api_key",
    meta: { label: "Key Hash" },
    size: 110,
    cell: ({ row }) => (
      <IdCell value={row.original.metadata?.user_api_key} variant="plain" onClick={row.original.onKeyHashClick} />
    ),
  },
  textColumn("key_alias", "Key Alias", "metadata.user_api_key_alias", 150),
  {
    header: headerFor("Model", "model", sortProps),
    id: "model",
    accessorKey: "model",
    meta: { label: "Model" },
    size: 200,
    cell: ({ row }) => <ModelCell row={row.original} />,
  },
  {
    header: headerFor("Tokens", "total_tokens", sortProps),
    id: "total_tokens",
    accessorKey: "total_tokens",
    size: 140,
    meta: { numeric: true, label: "Tokens" },
    cell: ({ row }) => <TokensCell row={row.original} />,
  },
  textColumn("user", "Internal User", "user", 150),
  textColumn("end_user", "End User", "end_user", 140),
  {
    header: "Tags",
    id: "request_tags",
    accessorKey: "request_tags",
    meta: { label: "Tags" },
    size: 150,
    cell: ({ row }) => <TagsCell tags={row.original.request_tags} />,
  },
  {
    id: "replay",
    header: "",
    meta: { label: "Replay" },
    size: 40,
    cell: ({ row }) => <ReplayButton row={row.original} />,
  },
];

export type AuditLogEntry = {
  id: string;
  updated_at: string;
  changed_by: string;
  changed_by_api_key: string;
  action: string;
  table_name: string;
  object_id: string;
  before_value: Record<string, any>;
  updated_values: Record<string, any>;
};
