import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { LogEntry } from "./columns";
import { getProviderLogoAndName } from "../provider_info_helpers";
import {
  CostCell,
  DurationCell,
  ModelCell,
  StatusLed,
  TagsCell,
  TokensCell,
  TypeCell,
  durationTone,
  timeToFirstTokenMs,
} from "./logCells";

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
    expect(label.parentElement?.querySelector(".led")).toHaveClass("text-err", "rotate-45");
  });

  it("treats a missing status as success", () => {
    render(<StatusLed row={logEntry({})} />);
    const led = screen.getByText("Success").parentElement?.querySelector(".led");
    expect(led).toHaveClass("text-ok");
    expect(led).not.toHaveClass("rotate-45");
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

describe("CostCell", () => {
  it("shows the session total with its label and the MCP share for a multi-call session", () => {
    render(
      <CostCell
        row={logEntry({
          spend: 0.01,
          session_total_count: 3,
          session_total_spend: 0.06,
          mcp_tool_call_count: 2,
          mcp_tool_call_spend: 0.002,
        })}
      />,
    );
    expect(screen.getByText("$0.060000")).toBeInTheDocument();
    expect(screen.getByText("session total")).toBeInTheDocument();
    expect(screen.getByText(/from 2 MCP/)).toHaveClass("text-warn");
  });

  it("shows the request's own spend without the session label for a single call", () => {
    render(<CostCell row={logEntry({ spend: 0.0042 })} />);
    expect(screen.getByText("$0.004200")).toBeInTheDocument();
    expect(screen.queryByText("session total")).not.toBeInTheDocument();
  });
});

describe("TypeCell", () => {
  it("counts each kind of call in a mixed session", async () => {
    const user = userEvent.setup();
    render(
      <TypeCell
        row={logEntry({ session_total_count: 4, session_llm_count: 2, session_agent_count: 1, session_mcp_count: 1 })}
      />,
    );
    await user.hover(screen.getByText("4"));
    expect(await screen.findByText("2 LLM • 1 Agent • 1 MCP")).toBeInTheDocument();
  });

  it("labels a single MCP call", () => {
    render(<TypeCell row={logEntry({ call_type: "call_mcp_tool" })} />);
    expect(screen.getByText("MCP")).toBeInTheDocument();
  });
});

describe("ModelCell", () => {
  it("prefers the MCP server logo and falls back to the provider logo when it is empty", () => {
    const mcpLogo = render(
      <ModelCell
        row={logEntry({
          custom_llm_provider: "anthropic",
          metadata: { mcp_tool_call_metadata: { mcp_server_logo_url: "https://example.com/mcp.png" } },
        })}
      />,
    );
    expect(mcpLogo.container.querySelector("img")).toHaveAttribute("src", "https://example.com/mcp.png");
    mcpLogo.unmount();

    const fallback = render(
      <ModelCell
        row={logEntry({
          custom_llm_provider: "anthropic",
          metadata: { mcp_tool_call_metadata: { mcp_server_logo_url: "" } },
        })}
      />,
    );
    expect(fallback.container.querySelector("img")).toHaveAttribute("src", getProviderLogoAndName("anthropic").logo);
  });
});

describe("TagsCell and TokensCell", () => {
  it("shows the first tag with a count of the rest, and a dash without tags", () => {
    const tagged = render(<TagsCell tags={{ team: "core", env: "prod", app: "chat" }} />);
    expect(screen.getByText("team: core +2")).toBeInTheDocument();
    tagged.unmount();

    render(<TagsCell tags={{}} />);
    expect(screen.getByText("-")).toBeInTheDocument();
  });

  it("shows zero for missing token counts", () => {
    const { container } = render(
      <TokensCell row={logEntry({ total_tokens: 0, prompt_tokens: 0, completion_tokens: 0 })} />,
    );
    expect(container).toHaveTextContent("0(0+0)");
  });
});
