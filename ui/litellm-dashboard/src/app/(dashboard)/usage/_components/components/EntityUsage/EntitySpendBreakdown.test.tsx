import { render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { EntitySpendBreakdown } from "./EntitySpendBreakdown";
import type { NamedRow } from "./entityBreakdowns";

beforeAll(() => {
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

const row = (key: string, spend: number, failed_requests = 0): NamedRow => ({
  key,
  name: key,
  spend,
  requests: failed_requests + 1,
  successful_requests: 1,
  failed_requests,
  tokens: 10,
});

describe("EntitySpendBreakdown", () => {
  it("leaves entities without spend out of both the chart and the table", async () => {
    const { container } = render(
      <EntitySpendBreakdown entityLabel="User" rows={[row("alice", 4.5), row("Unassigned", 0, 21)]} />,
    );

    await waitFor(() => {
      expect(container.querySelectorAll("path.recharts-rectangle")).toHaveLength(1);
    });
    expect(screen.getAllByText("alice").length).toBeGreaterThan(0);
    expect(screen.queryByText("Unassigned")).not.toBeInTheDocument();
  });
});
