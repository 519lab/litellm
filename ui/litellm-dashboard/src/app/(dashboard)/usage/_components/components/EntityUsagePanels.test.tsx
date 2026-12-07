import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { EntityUsagePanels } from "./EntityUsagePanels";

vi.mock("@/app/(dashboard)/hooks/customers/useCustomers", () => ({ useCustomers: () => ({ data: [] }) }));
vi.mock("@/app/(dashboard)/hooks/agents/useAgents", () => ({ useAgents: () => ({ data: undefined }) }));
vi.mock("@/components/user_agent_activity", () => ({ default: () => null }));
vi.mock("./EntityUsage/EntityUsage", () => ({
  default: function StatefulEntityUsage({ entityType }: { entityType: string }) {
    const [filter, setFilter] = useState<string | null>(null);
    return (
      <button type="button" onClick={() => setFilter("team-a")}>
        {entityType} filter: {filter ?? "none"}
      </button>
    );
  },
}));

const PROPS = {
  accessToken: "sk-admin",
  userRole: "Admin",
  dateValue: { from: new Date(2026, 11, 1), to: new Date(2026, 11, 7) },
  teams: [],
  organizations: [],
  tags: [],
  userOptions: [],
};

describe("EntityUsagePanels", () => {
  it("starts each entity view fresh instead of carrying the previous view's filter", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<EntityUsagePanels {...PROPS} view="team" />);

    await user.click(screen.getByRole("button", { name: "team filter: none" }));
    expect(screen.getByRole("button", { name: "team filter: team-a" })).toBeInTheDocument();

    rerender(<EntityUsagePanels {...PROPS} view="tag" />);

    expect(screen.getByRole("button", { name: "tag filter: none" })).toBeInTheDocument();
  });
});
