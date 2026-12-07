import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { orderProviders, ProviderChips } from "./ProviderChips";

describe("ProviderChips", () => {
  it("orders providers by count, then by name", () => {
    expect(orderProviders({ openai: 2, bedrock: 5, anthropic: 2 })).toEqual([
      ["bedrock", 5],
      ["anthropic", 2],
      ["openai", 2],
    ]);
  });

  it("totals every provider on the All chip and reports the chosen provider", () => {
    const onSelect = vi.fn();
    render(<ProviderChips counts={{ anthropic: 3, openai: 1 }} selected={null} onSelect={onSelect} />);

    expect(screen.getByRole("button", { name: /All providers 4/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /openai 1/ }));
    expect(onSelect).toHaveBeenCalledWith("openai");
  });

  it("keeps a selected provider that no longer has rows visible so it can be cleared", () => {
    const onSelect = vi.fn();
    render(<ProviderChips counts={{ anthropic: 3 }} selected="openai" onSelect={onSelect} />);

    const stale = screen.getByRole("button", { name: /openai 0/ });
    expect(stale).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(stale);
    expect(onSelect).toHaveBeenCalledWith(null);
  });
});
