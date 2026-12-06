import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Meter, MeterIndicator, MeterLabel, MeterTrack, meterTone } from "./meter";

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
});
