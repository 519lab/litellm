import { beforeEach, describe, expect, it, vi } from "vitest";
import { modelAvailableCall } from "../../networking";
import { fetchTeamModels, fetchUserModels, mergeTeamModelOptions } from "./modelOptions";
import { resolvePrefillOwner, selectPrefillModels } from "./prefill";

vi.mock("../../networking", () => ({
  modelAvailableCall: vi.fn(),
}));

const mockModelAvailableCall = vi.mocked(modelAvailableCall);

describe("fetchTeamModels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requests wildcard routes and access groups for the team and returns model ids", async () => {
    mockModelAvailableCall.mockResolvedValue({ data: [{ id: "gpt-4" }, { id: "claude" }] });
    await expect(fetchTeamModels("u1", "Admin", "tok", "team-1")).resolves.toEqual(["gpt-4", "claude"]);
    expect(mockModelAvailableCall).toHaveBeenCalledWith("tok", "u1", "Admin", true, "team-1", true);
  });

  it("returns an empty list when the request fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mockModelAvailableCall.mockRejectedValue(new Error("boom"));
    await expect(fetchTeamModels("u1", "Admin", "tok", null)).resolves.toEqual([]);
  });
});

describe("fetchUserModels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("passes the user's model ids to the setter", async () => {
    mockModelAvailableCall.mockResolvedValue({ data: [{ id: "gpt-4" }] });
    const setUserModels = vi.fn();
    await fetchUserModels("u1", "Admin", "tok", setUserModels);
    expect(mockModelAvailableCall).toHaveBeenCalledWith("tok", "u1", "Admin");
    expect(setUserModels).toHaveBeenCalledWith(["gpt-4"]);
  });

  it("leaves the models untouched when the request fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mockModelAvailableCall.mockRejectedValue(new Error("boom"));
    const setUserModels = vi.fn();
    await fetchUserModels("u1", "Admin", "tok", setUserModels);
    expect(setUserModels).not.toHaveBeenCalled();
  });
});

describe("mergeTeamModelOptions", () => {
  it("puts team models first, dedupes and drops the proxy-wide sentinel", () => {
    expect(mergeTeamModelOptions(["b", "all-proxy-models"], ["a", "b", "all-proxy-models"])).toEqual(["b", "a"]);
  });

  it("keeps the all-team-models sentinel", () => {
    expect(mergeTeamModelOptions([], ["all-team-models", "a"])).toEqual(["all-team-models", "a"]);
  });
});

describe("selectPrefillModels", () => {
  it("keeps only requested models that are available, in request order", () => {
    expect(selectPrefillModels(["c", "a", "x"], ["a", "b", "c"])).toEqual(["c", "a"]);
  });
});

describe("resolvePrefillOwner", () => {
  it("only lets admins prefill another user as the owner", () => {
    expect(resolvePrefillOwner("another_user", "Admin")).toBe("another_user");
    expect(resolvePrefillOwner("another_user", "Internal User")).toBe("you");
  });

  it("accepts the other owners for any role", () => {
    expect(resolvePrefillOwner("service_account", "Internal User")).toBe("service_account");
    expect(resolvePrefillOwner("you", "Admin")).toBe("you");
  });
});
