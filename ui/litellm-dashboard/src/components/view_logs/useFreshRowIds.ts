import { useState } from "react";

const NONE: ReadonlySet<string> = new Set();

export const newRowIds = (previous: ReadonlySet<string> | null, current: readonly string[]): ReadonlySet<string> =>
  previous === null || previous.size === 0 ? NONE : new Set(current.filter((id) => !previous.has(id)));

interface Snapshot {
  scope: string;
  idsKey: string;
  ids: ReadonlySet<string>;
  fresh: ReadonlySet<string>;
}

export function useFreshRowIds(ids: readonly string[], scope: string, enabled: boolean): ReadonlySet<string> {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const idsKey = ids.join("\n");

  if (snapshot === null || snapshot.scope !== scope || snapshot.idsKey !== idsKey) {
    const baseline = snapshot !== null && snapshot.scope === scope ? snapshot.ids : null;
    setSnapshot({ scope, idsKey, ids: new Set(ids), fresh: newRowIds(baseline, ids) });
  }

  return enabled && snapshot !== null ? snapshot.fresh : NONE;
}
