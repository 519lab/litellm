import { formatNumberWithCommas } from "@/utils/dataUtils";
import type { LogEntry } from "../columns";
import { durationTone } from "../logCells";

interface Tile {
  readonly label: string;
  readonly value: string;
  readonly tone?: string;
}

const tilesFor = (log: LogEntry): readonly Tile[] => [
  { label: "Request cost", value: log.spend ? `$${formatNumberWithCommas(log.spend, 8)}` : "-" },
  {
    label: "Duration",
    value: log.request_duration_ms != null ? `${(log.request_duration_ms / 1000).toFixed(3)} s` : "-",
    tone: log.request_duration_ms != null ? durationTone(log.request_duration_ms) : undefined,
  },
  { label: "Tokens", value: formatNumberWithCommas(log.total_tokens ?? 0) },
];

export function LogSummaryTiles({ logEntry }: { logEntry: LogEntry }) {
  return (
    <dl className="mb-6 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border">
      {tilesFor(logEntry).map((tile) => (
        <div key={tile.label} className="min-w-0 bg-card px-4 py-3">
          <dt className="eyebrow text-muted-foreground">{tile.label}</dt>
          <dd className={`mt-1 truncate font-display text-lg font-semibold tabular-nums ${tile.tone ?? ""}`}>
            {tile.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
