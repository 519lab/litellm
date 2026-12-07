"use client";

import { Meter as MeterPrimitive } from "@base-ui/react/meter";
import { type VariantProps } from "cva";
import * as React from "react";

import { cn, cva } from "@/lib/cva.config";

const meterIndicatorVariants = cva({
  base: "h-full rounded-full transition-[width] duration-300",
  variants: {
    tone: {
      default: "bg-grad",
      warning: "bg-warn",
      over: "bg-err",
    },
  },
  defaultVariants: { tone: "default" },
});

const Meter = React.forwardRef<React.ComponentRef<typeof MeterPrimitive.Root>, MeterPrimitive.Root.Props>(
  ({ className, ...props }, ref) => (
    <MeterPrimitive.Root
      ref={ref}
      data-slot="meter"
      className={cn("flex w-full flex-col gap-1.5", className)}
      {...props}
    />
  ),
);
Meter.displayName = "Meter";

const MeterLabel = React.forwardRef<React.ComponentRef<typeof MeterPrimitive.Label>, MeterPrimitive.Label.Props>(
  ({ className, ...props }, ref) => (
    <MeterPrimitive.Label
      ref={ref}
      data-slot="meter-label"
      className={cn("text-xs text-muted-foreground", className)}
      {...props}
    />
  ),
);
MeterLabel.displayName = "MeterLabel";

const MeterValue = React.forwardRef<React.ComponentRef<typeof MeterPrimitive.Value>, MeterPrimitive.Value.Props>(
  ({ className, ...props }, ref) => (
    <MeterPrimitive.Value
      ref={ref}
      data-slot="meter-value"
      className={cn("text-xs font-medium tabular-nums", className)}
      {...props}
    />
  ),
);
MeterValue.displayName = "MeterValue";

const MeterTrack = React.forwardRef<React.ComponentRef<typeof MeterPrimitive.Track>, MeterPrimitive.Track.Props>(
  ({ className, ...props }, ref) => (
    <MeterPrimitive.Track
      ref={ref}
      data-slot="meter-track"
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
      {...props}
    />
  ),
);
MeterTrack.displayName = "MeterTrack";

const MeterIndicator = React.forwardRef<
  React.ComponentRef<typeof MeterPrimitive.Indicator>,
  MeterPrimitive.Indicator.Props & VariantProps<typeof meterIndicatorVariants>
>(({ className, tone, ...props }, ref) => (
  <MeterPrimitive.Indicator
    ref={ref}
    data-slot="meter-indicator"
    className={cn(meterIndicatorVariants({ tone, className }))}
    {...props}
  />
));
MeterIndicator.displayName = "MeterIndicator";

type MeterSegmentTone = "default" | "warning" | "over";

const SEGMENT_FILL: Record<MeterSegmentTone, string> = {
  default: "bg-grad",
  warning: "bg-warn",
  over: "bg-err",
};

interface MeterSegmentsProps {
  value: number;
  max: number;
  count?: number;
  tone?: MeterSegmentTone;
  className?: string;
}

const gradientSlice = (index: number, count: number): React.CSSProperties => ({
  backgroundSize: `${count * 100}% 100%`,
  backgroundPosition: `${count > 1 ? (index / (count - 1)) * 100 : 0}% 0`,
});

function MeterSegments({ value, max, count = 16, tone = "default", className }: MeterSegmentsProps) {
  const filled = max > 0 ? Math.round(Math.min(Math.max(value, 0) / max, 1) * count) : 0;
  return (
    <div data-slot="meter-segments" aria-hidden="true" className={cn("flex w-full gap-[2px]", className)}>
      {Array.from({ length: count }, (_, index) => {
        const isFilled = index < filled;
        return (
          <span
            key={index}
            data-filled={isFilled}
            className={cn("h-2 flex-1 rounded-[1px]", isFilled ? SEGMENT_FILL[tone] : "bg-muted")}
            style={isFilled && tone === "default" ? gradientSlice(index, count) : undefined}
          />
        );
      })}
    </div>
  );
}

const meterTone = (value: number, max: number): "default" | "warning" | "over" => {
  const pct = max > 0 ? (value / max) * 100 : 0;
  if (pct > 100) return "over";
  if (pct >= 80) return "warning";
  return "default";
};

export { Meter, MeterLabel, MeterValue, MeterTrack, MeterIndicator, MeterSegments, meterTone, type MeterSegmentTone };
