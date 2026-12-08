"use client";

import { ProviderLogo } from "@/components/molecules/models/ProviderLogo";
import { cn } from "@/lib/cva.config";

interface ProviderChipsProps {
  readonly counts: Readonly<Record<string, number>>;
  readonly selected: string | null;
  readonly onSelect: (provider: string | null) => void;
}

export const orderProviders = (counts: Readonly<Record<string, number>>): readonly [string, number][] =>
  Object.entries(counts).sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b));

function Chip({
  active,
  onClick,
  children,
}: {
  readonly active: boolean;
  readonly onClick: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors",
        active
          ? "border-transparent bg-grad-solid text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function ProviderChips({ counts, selected, onSelect }: ProviderChipsProps) {
  const providers = orderProviders(counts);
  const total = providers.reduce((sum, [, count]) => sum + count, 0);
  const selectedMissing = selected !== null && !(selected in counts);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by provider">
      <Chip active={selected === null} onClick={() => onSelect(null)}>
        All providers <span className="font-mono text-[11px] opacity-70">{total}</span>
      </Chip>
      {providers.map(([provider, count]) => (
        <Chip key={provider} active={selected === provider} onClick={() => onSelect(provider)}>
          <span aria-hidden="true" className="contents">
            <ProviderLogo provider={provider} className="size-3.5" />
          </span>
          {provider} <span className="font-mono text-[11px] opacity-70">{count}</span>
        </Chip>
      ))}
      {selectedMissing ? (
        <Chip active onClick={() => onSelect(null)}>
          {selected} <span className="font-mono text-[11px] opacity-70">0</span>
        </Chip>
      ) : null}
    </div>
  );
}
