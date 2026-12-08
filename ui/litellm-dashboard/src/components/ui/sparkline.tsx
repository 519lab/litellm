import { useId } from "react";
import { cn } from "@/lib/cva.config";

interface SparklineProps {
  values: readonly number[];
  label: string;
  className?: string;
}

const WIDTH = 96;
const HEIGHT = 24;

const points = (values: readonly number[]): string => {
  const peak = Math.max(...values, 1);
  const step = values.length > 1 ? WIDTH / (values.length - 1) : 0;
  return values
    .map((v, i) => `${(i * step).toFixed(1)},${(HEIGHT - 2 - (v / peak) * (HEIGHT - 4)).toFixed(1)}`)
    .join(" ");
};

export function Sparkline({ values, label, className }: SparklineProps) {
  const gradientId = useId();
  if (values.length === 0) return null;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn("h-6 w-24 flex-none overflow-visible", className)}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="var(--grad-from)" />
          <stop offset="100%" stopColor="var(--grad-to)" />
        </linearGradient>
      </defs>
      <polyline
        points={points(values)}
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
