import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import React, { PropsWithChildren } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NotificationsManager from "../../molecules/notifications_manager";
import { keyCreateCall, keyCreateServiceAccountCall } from "../../networking";
import { KeyCreateExtras } from "./keyCreatePayload";
import { KeySubmitOptions, useKeySubmit } from "./useKeySubmit";

vi.mock("@/app/(dashboard)/hooks/keys/useKeys", () => ({
  keyKeys: { lists: () => ["keys"] },
}));

vi.mock("../../networking", () => ({
  keyCreateCall: vi.fn(),
  keyCreateServiceAccountCall: vi.fn(),
}));

vi.mock("../../molecules/notifications_manager", () => ({
  default: { info: vi.fn(), success: vi.fn(), fromBackend: vi.fn() },
}));

const mockKeyCreateCall = vi.mocked(keyCreateCall);
const mockServiceAccountCall = vi.mocked(keyCreateServiceAccountCall);

const extras: KeyCreateExtras = {
  keyOwner: "you",
  userId: "user-1",
  agentId: null,
  loggingSettings: [],
  disabledCallbacks: [],
  autoRotationEnabled: false,
  rotationInterval: "30d",
  modelAliases: {},
  routerSettings: null,
  budgetLimits: [],
  tagRateLimits: [],
  budgetFallbacks: {},
};

const wrapper = ({ children }: PropsWithChildren) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

const renderSubmit = (overrides: Partial<KeySubmitOptions> = {}) => {
  const options: KeySubmitOptions = {
    resetFields: vi.fn(),
    accessToken: "tok",
    userID: "user-1",
    existingKeys: [{ team_id: "team-a", key_alias: "taken" }],
    extras,
    addKey: vi.fn(),
    onSubmitting: vi.fn(),
    onCreated: vi.fn(),
    ...overrides,
  };
  const { result } = renderHook(() => useKeySubmit(options), { wrapper });
  return { submit: result.current, options };
};

describe("useKeySubmit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockKeyCreateCall.mockResolvedValue({ key: "sk-new" });
    mockServiceAccountCall.mockResolvedValue({ key: "sk-svc" });
  });

  it("creates a personal key and reports the new key", async () => {
    const { submit, options } = renderSubmit();
    await submit({ key_alias: "fresh", team_id: "team-a" });

    expect(mockKeyCreateCall).toHaveBeenCalledWith("tok", "user-1", expect.objectContaining({ user_id: "user-1" }));
    expect(mockServiceAccountCall).not.toHaveBeenCalled();
    expect(options.addKey).toHaveBeenCalledWith({ key: "sk-new" });
    expect(options.onCreated).toHaveBeenCalledWith("sk-new");
    expect(options.resetFields).toHaveBeenCalled();
  });

  it("uses the service account endpoint for service account keys", async () => {
    const { submit } = renderSubmit({ extras: { ...extras, keyOwner: "service_account" } });
    await submit({ key_alias: "svc", team_id: "team-a" });

    expect(mockServiceAccountCall).toHaveBeenCalledWith("tok", expect.objectContaining({ key_alias: "svc" }));
    expect(mockKeyCreateCall).not.toHaveBeenCalled();
  });

  it("rejects an alias already used in the same team before calling the API", async () => {
    const { submit, options } = renderSubmit();
    await submit({ key_alias: "taken", team_id: "team-a" });

    expect(NotificationsManager.fromBackend).toHaveBeenCalledWith(
      "Error creating the key: Error: Key alias taken already exists for team with ID team-a, please provide another key alias",
    );
    expect(options.onSubmitting).not.toHaveBeenCalled();
    expect(mockKeyCreateCall).not.toHaveBeenCalled();
  });

  it("stops an agent key without a selected agent after announcing the call", async () => {
    const { submit, options } = renderSubmit({ extras: { ...extras, keyOwner: "agent", agentId: null } });
    await submit({ key_alias: "bot" });

    expect(NotificationsManager.info).toHaveBeenCalledWith("Making API Call");
    expect(options.onSubmitting).toHaveBeenCalled();
    expect(NotificationsManager.fromBackend).toHaveBeenCalledWith("Please select an agent");
    expect(mockKeyCreateCall).not.toHaveBeenCalled();
  });

  it("reports API failures without marking the key as created", async () => {
    mockKeyCreateCall.mockRejectedValue(new Error("boom"));
    const { submit, options } = renderSubmit();
    await submit({ key_alias: "fresh" });

    expect(NotificationsManager.fromBackend).toHaveBeenCalledWith("Error creating the key: Error: boom");
    expect(options.onCreated).not.toHaveBeenCalled();
  });
});
