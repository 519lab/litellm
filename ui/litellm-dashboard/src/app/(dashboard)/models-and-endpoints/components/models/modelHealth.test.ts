import { describe, expect, it } from "vitest";
import { STALE_AFTER_MS } from "@/components/TelemetryRail/telemetry";
import { modelHealth, testOutcomeFromError, toTestOutcome } from "./modelHealth";

const NOW = Date.parse("2026-12-07T12:00:00Z");
const check = (status: string, checkedAt: string | null, name = "claude-haiku") => ({
  model_name: name,
  status,
  checked_at: checkedAt,
});

describe("modelHealth", () => {
  it("matches a check stored under the deployment id before one stored under its model name", () => {
    const health = {
      latest_health_checks: {
        "m-1": check("healthy", "2026-12-07T11:59:00Z"),
        "claude-haiku": check("unhealthy", "2026-12-07T11:59:00Z"),
      },
    };
    expect(modelHealth(health, { id: "m-1", modelName: "claude-haiku" }, NOW)).toEqual({
      kind: "healthy",
      checkedAt: Date.parse("2026-12-07T11:59:00Z"),
      stale: false,
    });
    expect(modelHealth(health, { id: "m-2", modelName: "claude-haiku" }, NOW).kind).toBe("unhealthy");
  });

  it("is unchecked when nothing matches or health is unavailable", () => {
    expect(modelHealth({ latest_health_checks: {} }, { id: "m-1", modelName: "x" }, NOW)).toEqual({
      kind: "unchecked",
    });
    expect(modelHealth(null, { id: "m-1", modelName: "x" }, NOW)).toEqual({ kind: "unchecked" });
  });

  it("marks a check older than the stale window, or with no time, as stale", () => {
    const old = new Date(NOW - STALE_AFTER_MS - 1).toISOString();
    const fresh = new Date(NOW - STALE_AFTER_MS + 1000).toISOString();
    const at = (checkedAt: string | null) =>
      modelHealth({ latest_health_checks: { "m-1": check("healthy", checkedAt) } }, { id: "m-1", modelName: "x" }, NOW);
    expect(at(old)).toMatchObject({ stale: true });
    expect(at(fresh)).toMatchObject({ stale: false });
    expect(at(null)).toMatchObject({ stale: true, checkedAt: null });
  });
});

describe("toTestOutcome", () => {
  it("passes with the elapsed time when no endpoint is unhealthy", () => {
    expect(toTestOutcome({ healthy_count: 1, unhealthy_count: 0, unhealthy_endpoints: [] }, 412)).toEqual({
      kind: "passed",
      ms: 412,
    });
  });

  it("fails with the first line of the first endpoint's error, shortened", () => {
    const long = `AuthenticationError: ${"x".repeat(200)}\nstack trace`;
    const outcome = toTestOutcome({ unhealthy_count: 1, unhealthy_endpoints: [{ error: long }] }, 10);
    expect(outcome.kind).toBe("failed");
    expect(outcome.kind === "failed" && outcome.message.startsWith("AuthenticationError: x")).toBe(true);
    expect(outcome.kind === "failed" && outcome.message.length).toBe(121);
    expect(toTestOutcome({ unhealthy_count: 1, unhealthy_endpoints: [] }, 10)).toEqual({
      kind: "failed",
      message: "Health check failed",
    });
  });

  it("does not pass a check that found no endpoint to test", () => {
    expect(toTestOutcome({ healthy_count: 0, unhealthy_count: 0, unhealthy_endpoints: [] }, 5)).toEqual({
      kind: "failed",
      message: "Health check failed",
    });
  });

  it("fails on a response it cannot read", () => {
    expect(toTestOutcome("nope", 10)).toEqual({ kind: "failed", message: "Unexpected health check response" });
  });
});

describe("testOutcomeFromError", () => {
  it("reads the unhealthy body that /health returns with a 503", () => {
    const body = {
      healthy_endpoints: [],
      unhealthy_count: 1,
      unhealthy_endpoints: [
        { model: "openai/gpt-5.1", error: "litellm.AuthenticationError: bad key\nstack trace: ..." },
      ],
    };
    expect(testOutcomeFromError(new Error(JSON.stringify(body)))).toEqual({
      kind: "failed",
      message: "litellm.AuthenticationError: bad key",
    });
  });

  it("falls back to the first line of any other error", () => {
    expect(testOutcomeFromError(new Error("Network down\ndetails"))).toEqual({
      kind: "failed",
      message: "Network down",
    });
    expect(testOutcomeFromError(new Error(JSON.stringify({ unhealthy_count: 0 })))).toEqual({
      kind: "failed",
      message: "Health check failed",
    });
    expect(testOutcomeFromError("weird")).toEqual({ kind: "failed", message: "Health check failed" });
  });
});
