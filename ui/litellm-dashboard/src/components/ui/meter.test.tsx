import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type * as React from "react";
import { Meter, MeterIndicator, MeterLabel, MeterSegments, MeterTrack, meterTone } from "./meter";

const renderMeter = (value: number, max: number) =>
  render(
    <Meter value={value} max={max}>
      <MeterLabel>Seats</MeterLabel>
      <MeterTrack>
        <MeterIndicator />
      </MeterTrack>
    </Meter>,
  );

describe("Meter", () => {
  it("exposes the value and range through the meter role", () => {
    renderMeter(5, 10);
    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuenow", "5");
    expect(meter).toHaveAttribute("aria-valuemax", "10");
    expect(screen.getByText("Seats")).toHaveAttribute("data-slot", "meter-label");
  });

  it("fills the indicator proportionally to value/max", () => {
    const { container } = renderMeter(5, 10);
    const indicator = container.querySelector('[data-slot="meter-indicator"]');
    expect(indicator).toHaveStyle({ width: "50%" });
  });

  it("caps the indicator at 100% when the value exceeds the max", () => {
    const { container } = renderMeter(15, 10);
    const indicator = container.querySelector('[data-slot="meter-indicator"]');
    expect(indicator).toHaveStyle({ width: "100%" });
  });
});

describe("meterTone", () => {
  it("is default below 80%, warning from 80% to 100%, and over past 100%", () => {
    expect(meterTone(79, 100)).toBe("default");
    expect(meterTone(80, 100)).toBe("warning");
    expect(meterTone(100, 100)).toBe("warning");
    expect(meterTone(101, 100)).toBe("over");
  });

  it("treats a missing or zero max as no usage", () => {
    expect(meterTone(50, 0)).toBe("default");
  });

  it("fills segments in proportion, clamping overspend and ignoring a zero budget or negative spend", () => {
    const filled = (ui: React.ReactElement) => {
      const { container, unmount } = render(ui);
      const count = container.querySelectorAll('[data-filled="true"]').length;
      unmount();
      return count;
    };
    expect(filled(<MeterSegments value={50} max={100} count={10} />)).toBe(5);
    expect(filled(<MeterSegments value={500} max={100} count={10} />)).toBe(10);
    expect(filled(<MeterSegments value={50} max={0} count={10} />)).toBe(0);
    expect(filled(<MeterSegments value={-5} max={100} count={10} />)).toBe(0);
  });

  it("slices one gradient across the default segments and paints warning and over as solid tones", () => {
    const { container, rerender } = render(<MeterSegments value={100} max={100} count={3} />);
    const segments = () => [...container.querySelectorAll<HTMLElement>('[data-slot="meter-segments"] > span')];
    expect(segments().map((segment) => segment.style.backgroundPosition)).toEqual(["0% 0px", "50% 0px", "100% 0px"]);
    rerender(<MeterSegments value={100} max={100} count={3} tone="over" />);
    expect(segments()[0]).toHaveClass("bg-err");
    expect(segments()[0].style.backgroundPosition).toBe("");
  });
});
