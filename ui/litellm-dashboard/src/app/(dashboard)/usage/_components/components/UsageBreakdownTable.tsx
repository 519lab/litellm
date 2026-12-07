import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatNumberWithCommas } from "@/utils/dataUtils";

export interface BreakdownRow {
  key: string;
  name: string;
  spend: number;
  successful_requests: number;
  failed_requests: number;
  tokens: number;
}

interface UsageBreakdownTableProps {
  label: string;
  rows: readonly BreakdownRow[];
  spendDecimals: number;
  renderName?: (row: BreakdownRow) => ReactNode;
}

const NUMERIC = "text-right font-mono tabular-nums";

export function UsageBreakdownTable({ label, rows, spendDecimals, renderName }: UsageBreakdownTableProps) {
  return (
    <Table className="text-[13px]">
      <TableHeader>
        <TableRow>
          <TableHead className="eyebrow text-muted-foreground">{label}</TableHead>
          <TableHead className="eyebrow text-right text-muted-foreground">Spend</TableHead>
          <TableHead className="eyebrow text-right text-muted-foreground">Successful</TableHead>
          <TableHead className="eyebrow text-right text-muted-foreground">Failed</TableHead>
          <TableHead className="eyebrow text-right text-muted-foreground">Tokens</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell className="max-w-56 truncate font-medium" title={row.name}>
              {renderName ? renderName(row) : row.name}
            </TableCell>
            <TableCell className={NUMERIC}>${formatNumberWithCommas(row.spend, spendDecimals)}</TableCell>
            <TableCell className={NUMERIC}>{row.successful_requests.toLocaleString()}</TableCell>
            <TableCell className={`${NUMERIC} ${row.failed_requests > 0 ? "text-err" : "text-muted-foreground"}`}>
              {row.failed_requests.toLocaleString()}
            </TableCell>
            <TableCell className={NUMERIC}>{row.tokens.toLocaleString()}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
