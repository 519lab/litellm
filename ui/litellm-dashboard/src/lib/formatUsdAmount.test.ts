import { describe, expect, it } from "vitest";
import { formatUsdAmount } from "./formatUsdAmount";

describe("formatUsdAmount", () => {
  it("keeps whole amounts bare and shows cents otherwise", () => {
    expect(formatUsdAmount(1500)).toBe("$1,500");
    expect(formatUsdAmount(50.5)).toBe("$50.50");
  });

  it("shows significant digits instead of rounding an amount below the shown precision to zero", () => {
    expect(formatUsdAmount(0.00001)).toBe("$0.00001");
    expect(formatUsdAmount(0.0000166, 4)).toBe("$0.000017");
    expect(formatUsdAmount(0.005)).toBe("$0.005");
  });

  it("uses the requested precision for amounts it can show", () => {
    expect(formatUsdAmount(42, 4)).toBe("$42.0000");
    expect(formatUsdAmount(0, 4)).toBe("$0.0000");
  });
});
