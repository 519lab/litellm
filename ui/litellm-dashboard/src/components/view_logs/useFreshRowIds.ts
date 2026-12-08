import { useState } from "react";

const NONE: ReadonlySet<string> = new Set();

export const newRowIds = (previous: ReadonlySet<string> | null, current: readonly string[]): ReadonlySet<string> =>
  previous === null || previous.size === 0 ? NONE : new Set(current.filter((id) => !previous.has(id)));

interface FreshRowQuery {
  ids: readonly string[];
  scope: string;
  version: number | undefined;
  settled: boolean;
  live: boolean;
}

interface Snapshot {
  scope: string;
  version: number | undefined;
  idsKey: string;
  ids: ReadonlySet<string>;
  fresh: ReadonlySet<string>;
}

export function useFreshRowIds({ ids, scope, version, settled, live }: FreshRowQuery): ReadonlySet<string> {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const idsKey = ids.join("\n");
  const changed =
    snapshot === null || snapshot.scope !== scope || snapshot.version !== version || snapshot.idsKey !== idsKey;

  if (settled && changed) {
    const sameView = snapshot !== null && snapshot.scope === scope;
    const fresh = live && sameView ? newRowIds(snapshot.ids, ids) : NONE;
    setSnapshot({ scope, version, idsKey, ids: new Set(ids), fresh });
  }

  return live && settled && snapshot !== null ? snapshot.fresh : NONE;
}
