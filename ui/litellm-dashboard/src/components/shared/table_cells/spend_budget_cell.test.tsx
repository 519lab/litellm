import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SpendBudgetCell, budgetState } from "./spend_budget_cell";

const filledSegments = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-slot="meter-segments"] > span')].filter(
    (segment) => segment.getAttribute("data-filled") === "true",
  );

describe("SpendBudgetCell", () => {
  it("shows Unlimited and renders no meter when there is no budget", () => {
    const { container } = render(<SpendBudgetCell spend={0.5} maxBudget={null} />);
    expect(screen.getByText("· Unlimited")).toBeInTheDocument();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    expect(container.querySelector('[data-slot="meter-segments"]')).toBeNull();
  });

  it("shows $0.00 for zero or undefined spend, never a hyphen", () => {
    const { rerender } = render(<SpendBudgetCell spend={0} maxBudget={100} />);
    expect(screen.getByText("$0.00")).toBeInTheDocument();
    expect(screen.queryByText("-")).not.toBeInTheDocument();
    rerender(<SpendBudgetCell spend={null} maxBudget={null} />);
    expect(screen.getByText("$0.00")).toBeInTheDocument();
    expect(screen.queryByText("-")).not.toBeInTheDocument();
  });

  it("renders a meter carrying the spend and budget, filling segments in proportion", () => {
    const { container } = render(<SpendBudgetCell spend={25} maxBudget={100} />);
    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuenow", "25");
    expect(meter).toHaveAttribute("aria-valuemax", "100");
    expect(screen.getByText("/ $100")).toBeInTheDocument();
    expect(filledSegments(container)).toHaveLength(4);
    expect(filledSegments(container)[0]).toHaveClass("bg-grad");
  });

  it("warns from 80%, flags near budget from 95%, and says exhausted at the limit for a key", () => {
    const { container, rerender } = render(<SpendBudgetCell spend={80} maxBudget={100} />);
    expect(filledSegments(container)[0]).toHaveClass("bg-warn");
    expect(screen.queryByText(/budget$/i)).not.toBeInTheDocument();

    rerender(<SpendBudgetCell spend={95} maxBudget={100} />);
    expect(filledSegments(container)[0]).toHaveClass("bg-err");
    expect(screen.getByText("Near budget")).toHaveClass("text-err");

    rerender(<SpendBudgetCell spend={100} maxBudget={100} />);
    expect(screen.getByText("Budget exhausted")).toBeInTheDocument();
    expect(filledSegments(container)).toHaveLength(16);
  });

  it("falls back to the team budget, labels it, and applies the team's over-the-limit rule", () => {
    render(<SpendBudgetCell spend={200} maxBudget={null} teamMaxBudget={200} />);
    expect(screen.getByText("/ $200 (Team)")).toBeInTheDocument();
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuemax", "200");
    expect(screen.getByText("Near budget")).toBeInTheDocument();
    expect(screen.queryByText("Budget exhausted")).not.toBeInTheDocument();
  });
});

describe("budgetState", () => {
  it("treats spend equal to the budget as exhausted only when the limit itself blocks", () => {
    expect(budgetState(10, 10, "blocks-at-limit").note).toBe("Budget exhausted");
    expect(budgetState(10, 10, "blocks-over-limit").note).toBe("Near budget");
    expect(budgetState(10.01, 10, "blocks-over-limit").note).toBe("Budget exhausted");
  });

  it("keeps the default tone below 80%", () => {
    expect(budgetState(79.9, 100, "blocks-at-limit")).toEqual({ tone: "default", note: null });
  });
});

describe("tiny amounts", () => {
  it("shows tiny spend and a tiny budget side by side so they can be compared", () => {
    render(<SpendBudgetCell spend={0.0000166} maxBudget={0.00001} />);
    expect(screen.getByText("$0.000017")).toBeInTheDocument();
    expect(screen.getByText("/ $0.00001")).toBeInTheDocument();
    expect(screen.getByText("Budget exhausted")).toBeInTheDocument();
  });
});
