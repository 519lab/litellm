import { describe, expect, it } from "vitest";
import {
  buildTimeline,
  formatMode,
  getRiskScore,
  matchCountLabel,
  modeMatches,
  parseRequestTime,
  riskTone,
} from "./guardrailEntry";
import type { GuardrailInformation } from "./guardrailTypes";

const entry = (overrides: Partial<GuardrailInformation> = {}): GuardrailInformation => ({
  duration: 0.1,
  start_time: 100,
  end_time: 100.1,
  guardrail_mode: "pre_call",
  guardrail_name: "rail",
  guardrail_status: "success",
  guardrail_response: null,
  masked_entity_count: {},
  ...overrides,
});

describe("guardrail mode", () => {
  it("matches every stage of a multi-stage mode, including a default list", () => {
    expect(modeMatches(["pre_call", "post_call"], "post_call")).toBe(true);
    expect(modeMatches({ default: ["during_call"] }, "during_call")).toBe(true);
    expect(modeMatches({ default: "pre_call" }, "post_call")).toBe(false);
    expect(modeMatches({ tags: "pre_call" }, "pre_call")).toBe(false);
    expect(modeMatches(null, "pre_call")).toBe(false);
  });

  it("formats the first mode for display and a dash when there is none", () => {
    expect(formatMode(["logging_only", "pre_call"])).toBe("LOGGING-ONLY");
    expect(formatMode({ default: "post_call" })).toBe("POST-CALL");
    expect(formatMode([])).toBe("—");
    expect(formatMode(null)).toBe("—");
  });
});

describe("risk", () => {
  it("prefers the backend score and gives failed evaluations none", () => {
    expect(getRiskScore(entry({ risk_score: 8 }))).toBe(8);
    expect(getRiskScore(entry({ risk_score: 8, guardrail_status: "failure" }))).toBeNull();
  });

  it("derives a score from matches and confidence, with a floor of 2 once anything matched", () => {
    expect(getRiskScore(entry({ patterns_checked: 4, masked_entity_count: { EMAIL: 2 }, confidence_score: 0.5 }))).toBe(
      5,
    );
    expect(getRiskScore(entry({ patterns_checked: 100, masked_entity_count: { EMAIL: 1 } }))).toBe(2);
    expect(getRiskScore(entry())).toBe(0);
  });

  it("bands scores into ok, warn and err at 3 and 6", () => {
    expect([3, 3.1, 6, 6.1].map(riskTone)).toEqual(["ok", "warn", "warn", "err"]);
  });
});

describe("matchCountLabel", () => {
  it("shows matches out of patterns checked, or the bare count, or nothing", () => {
    expect(matchCountLabel(entry({ patterns_checked: 5, masked_entity_count: { A: 1 } }))).toBe("1/5 matched");
    expect(matchCountLabel(entry({ masked_entity_count: { A: 2, B: 1 } }))).toBe("3 matched");
    expect(matchCountLabel(entry())).toBeNull();
  });
});

describe("buildTimeline", () => {
  it("orders pre-call, LLM, during-call and post-call stages with offsets from the first guardrail", () => {
    const timeline = buildTimeline([
      entry({ guardrail_name: "post", guardrail_mode: "post_call", start_time: 102, end_time: 102.05 }),
      entry({ guardrail_name: "pre", start_time: 100, end_time: 100.2, guardrail_status: "failure" }),
      entry({ guardrail_name: "during", guardrail_mode: "during_call", start_time: 100.5, end_time: 101 }),
    ]);

    expect(timeline.map((item) => [item.label, item.offsetMs])).toEqual([
      ["Request received", 0],
      ["Pre-call guardrail: pre", 200],
      ["LLM call", 2000],
      ["During-call guardrail: during", 1000],
      ["Post-call guardrail: post", 2050],
      ["Response returned", 2050],
    ]);
    expect(timeline.filter((item) => item.type === "guardrail").map((item) => item.isSuccess)).toEqual([
      false,
      true,
      true,
    ]);
  });

  it("ends the LLM call and the response at the request's end when nothing runs after the model", () => {
    const timeline = buildTimeline([entry({ end_time: 100.3 })], { endTime: 100.76 });

    expect(timeline.map((item) => [item.type, item.offsetMs])).toEqual([
      ["request", 0],
      ["guardrail", 300],
      ["llm", 760],
      ["response", 760],
    ]);
  });

  it("marks the LLM call skipped only when a pre-call guardrail intervened and the request failed", () => {
    const intervened = [entry({ guardrail_status: "guardrail_intervened" })];
    const llmOf = (timeline: ReturnType<typeof buildTimeline>) => timeline.find((item) => item.type === "llm");

    expect(llmOf(buildTimeline(intervened, { endTime: 100.014, failed: true }))).toEqual({
      type: "llm",
      label: "LLM call skipped: blocked by a pre-call guardrail",
      offsetMs: null,
      skipped: true,
    });
    expect(llmOf(buildTimeline(intervened, { endTime: 100.5, failed: false }))).toMatchObject({
      skipped: false,
      offsetMs: 500,
    });
    expect(
      llmOf(buildTimeline([entry({ guardrail_status: "guardrail_failed_to_respond" })], { failed: true })),
    ).toMatchObject({ skipped: false });
    expect(
      llmOf(
        buildTimeline([entry({ guardrail_mode: "post_call", guardrail_status: "guardrail_intervened" })], {
          failed: true,
        }),
      ),
    ).toMatchObject({ skipped: false });
  });

  it("gives the LLM call no time rather than inventing one when the request end is unknown", () => {
    const timeline = buildTimeline([entry({ end_time: 100.3 })]);

    expect(timeline.find((item) => item.type === "llm")?.offsetMs).toBeNull();
    expect(timeline.find((item) => item.type === "response")?.offsetMs).toBe(300);
  });

  it("lists a multi-stage guardrail in each of its stages and treats logging-only as post-call", () => {
    const labels = buildTimeline([
      entry({ guardrail_mode: ["pre_call", "post_call"] }),
      entry({ guardrail_name: "audit", guardrail_mode: "logging_only" }),
    ]).map((item) => item.label);

    expect(labels).toContain("Pre-call guardrail: rail");
    expect(labels).toContain("Post-call guardrail: rail");
    expect(labels).toContain("Post-call guardrail: audit");
  });

  it("is empty without entries", () => {
    expect(buildTimeline([])).toEqual([]);
  });
});

describe("parseRequestTime", () => {
  it("reads an offset timestamp as epoch seconds and ignores missing or invalid ones", () => {
    expect(parseRequestTime("2026-12-07T01:40:29.255+00:00")).toBe(1796607629.255);
    expect(parseRequestTime("not a date")).toBeUndefined();
    expect(parseRequestTime(undefined)).toBeUndefined();
  });
});
