import { describe, expect, it } from "vitest";
import type { KeyResponse } from "../key_team_helpers/key_list";
import { getKeyStatus, keySubtitle } from "./keyTableColumns";

const key = (overrides: Partial<KeyResponse>): KeyResponse => ({ key_name: "sk-...wxyz", ...overrides }) as KeyResponse;
const NOW = Date.parse("2026-12-07T12:00:00Z");

describe("keySubtitle", () => {
  it("pairs the key prefix with how long ago it was last used", () => {
    expect(keySubtitle(key({ last_active: "2026-12-07T11:55:00Z" }), NOW)).toBe("sk-...wxyz · active 5m ago");
    expect(keySubtitle(key({ last_active: "2026-12-04T12:00:00Z" }), NOW)).toBe("sk-...wxyz · active 3d ago");
  });

  it("says there is no recorded use instead of guessing when last_active is missing or unreadable", () => {
    expect(keySubtitle(key({ last_active: null }), NOW)).toBe("sk-...wxyz · no recorded use");
    expect(keySubtitle(key({ last_active: "not a date" }), NOW)).toBe("sk-...wxyz · no recorded use");
  });

  it("shows only the activity when the key has no display name", () => {
    expect(keySubtitle(key({ key_name: "", last_active: "2026-12-07T11:59:30Z" }), NOW)).toBe("active 30s ago");
  });
});

describe("getKeyStatus", () => {
  it("calls a key over budget once its spend reaches the budget, the point where the proxy rejects it", () => {
    expect(getKeyStatus(key({ spend: 10, max_budget: 10 })).label).toBe("Over budget");
    expect(getKeyStatus(key({ spend: 9.99, max_budget: 10 })).label).toBe("Active");
    expect(getKeyStatus(key({ spend: 10, max_budget: null })).label).toBe("Active");
  });

  it("reports blocked and expired ahead of the budget", () => {
    expect(getKeyStatus(key({ spend: 10, max_budget: 1, blocked: true })).label).toBe("Blocked");
    expect(getKeyStatus(key({ spend: 10, max_budget: 1, expires: "2000-01-01T00:00:00Z" })).label).toBe("Expired");
  });
});
