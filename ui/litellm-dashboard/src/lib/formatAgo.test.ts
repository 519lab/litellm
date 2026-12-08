import { describe, expect, it } from "vitest";
import { formatAgo } from "./formatAgo";

describe("formatAgo", () => {
  it("describes elapsed time in the largest sensible unit", () => {
    const now = 1_000_000_000;
    expect(formatAgo(now - 30_000, now)).toBe("30s ago");
    expect(formatAgo(now - 5 * 60_000, now)).toBe("5m ago");
    expect(formatAgo(now - 3 * 3_600_000, now)).toBe("3h ago");
    expect(formatAgo(now - 3 * 86_400_000, now)).toBe("3d ago");
  });
});
