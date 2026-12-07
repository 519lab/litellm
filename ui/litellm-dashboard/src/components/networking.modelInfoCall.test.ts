import { afterEach, describe, expect, it, vi } from "vitest";
import * as Networking from "./networking";

vi.mock("./molecules/notifications_manager", () => ({
  default: { info: vi.fn(), success: vi.fn(), error: vi.fn(), fromBackend: vi.fn() },
}));

describe("modelInfoCall filters", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  const requestedParams = async (filters: Networking.ModelInfoFilters): Promise<URLSearchParams> => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) });
    global.fetch = mockFetch as unknown as typeof fetch;
    await Networking.modelInfoCall(
      "token",
      "user",
      "Admin",
      1,
      50,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      filters,
    );
    return new URL(String(mockFetch.mock.calls[0][0]), "http://proxy").searchParams;
  };

  it("sends each set filter as its query parameter", async () => {
    const params = await requestedParams({
      provider: "anthropic",
      accessGroup: "fast",
      model: "claude-haiku",
      directAccess: true,
    });

    expect(params.get("provider")).toBe("anthropic");
    expect(params.get("accessGroup")).toBe("fast");
    expect(params.get("model")).toBe("claude-haiku");
    expect(params.get("directAccess")).toBe("true");
    expect(params.get("include_team_models")).toBe("true");
  });

  it("leaves unset filters and a false directAccess out of the request", async () => {
    const params = await requestedParams({ directAccess: false });

    expect(["provider", "accessGroup", "model", "directAccess"].filter((key) => params.has(key))).toEqual([]);
  });
});
