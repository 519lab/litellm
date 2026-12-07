import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { LogEntry } from "./columns";
import { DurationCell, StatusLed, durationTone, timeToFirstTokenMs } from "./logCells";

const logEntry = (overrides: Partial<LogEntry>): LogEntry => ({
  request_id: "req-1",
  api_key: "key-1",
  team_id: "team-1",
  model: "gpt-4o",
  model_id: "model-1",
  call_type: "acompletion",
  spend: 0,
  total_tokens: 10,
  prompt_tokens: 5,
  completion_tokens: 5,
  startTime: "2026-07-07T09:50:13Z",
  endTime: "2026-07-07T09:50:14Z",
  cache_hit: "false",
  messages: [],
  response: {},
  ...overrides,
});

describe("StatusLed", () => {
  it("names a failed request and lights the error tone", () => {
    render(<StatusLed row={logEntry({ metadata: { status: "failure" } })} />);
    const label = screen.getByText("Failure");
    expect(label).toHaveClass("sr-only");
    expect(label.parentElement?.querySelector(".led")).toHaveClass("text-err");
  });

  it("treats a missing status as success", () => {
    render(<StatusLed row={logEntry({})} />);
    expect(screen.getByText("Success").parentElement?.querySelector(".led")).toHaveClass("text-ok");
  });
});

describe("durationTone", () => {
  it("is neutral under 3s, warns from 3s and errors from 10s", () => {
    expect([2_999, 3_000, 9_999, 10_000].map(durationTone)).toEqual(["", "text-warn", "text-warn", "text-err"]);
  });
});

describe("DurationCell", () => {
  it("shows seconds in the tone for the duration and a dash when there is none", () => {
    const { unmount } = render(<DurationCell ms={12_340} />);
    expect(screen.getByText("12.34")).toHaveClass("text-err");
    unmount();

    render(<DurationCell ms={undefined} />);
    expect(screen.getByText("-")).toBeInTheDocument();
  });
});

describe("timeToFirstTokenMs", () => {
  it("is null for a non-streaming request whose first token time is its end time", () => {
    expect(timeToFirstTokenMs(logEntry({ completionStartTime: "2026-07-07T09:50:14Z" }))).toBeNull();
  });

  it("measures from the start time for a streamed request", () => {
    expect(timeToFirstTokenMs(logEntry({ completionStartTime: "2026-07-07T09:50:13.250Z" }))).toBe(250);
  });
});
