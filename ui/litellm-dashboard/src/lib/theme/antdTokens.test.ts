import { describe, expect, it } from "vitest";
import { antdTokens } from "./antdTokens";

describe("antdTokens", () => {
  it("gives each scheme its own surfaces and text so antd matches the dashboard palette", () => {
    const light = antdTokens("light");
    const dark = antdTokens("dark");
    expect(light.colorBgContainer).toBe("#ffffff");
    expect(dark.colorBgContainer).toBe("#10121c");
    expect(light.colorText).not.toBe(dark.colorText);
  });

  it("uses a primary that keeps white button text above 4.5:1 in both schemes", () => {
    const luminance = (hex: string) => {
      const channel = (offset: number) => {
        const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
    };
    const contrastWithWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);
    expect(contrastWithWhite(String(antdTokens("light").colorPrimary))).toBeGreaterThanOrEqual(4.5);
    expect(contrastWithWhite(String(antdTokens("dark").colorPrimary))).toBeGreaterThanOrEqual(4.5);
  });

  it("loads the dashboard fonts rather than antd's system stack", () => {
    expect(antdTokens("dark").fontFamily).toContain("--font-inter");
    expect(antdTokens("light").fontFamilyCode).toContain("--font-jetbrains-mono");
  });
});
