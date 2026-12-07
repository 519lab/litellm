import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkEuAiActCompliance, checkGdprCompliance } from "@/components/networking";
import { renderWithProviders, screen } from "../../../../tests/test-utils";
import CompliancePanel from "./CompliancePanel";

vi.mock("@/components/networking", () => ({
  checkEuAiActCompliance: vi.fn(),
  checkGdprCompliance: vi.fn(),
}));

const logEntry = { request_id: "req-1", model: "claude-haiku" };

describe("CompliancePanel", () => {
  beforeEach(() => {
    vi.mocked(checkEuAiActCompliance).mockReset();
    vi.mocked(checkGdprCompliance).mockReset();
  });

  it("marks a compliant and a non-compliant regulation and lists each check once expanded", async () => {
    const user = userEvent.setup();
    vi.mocked(checkEuAiActCompliance).mockResolvedValue({
      compliant: true,
      regulation: "EU AI Act",
      checks: [{ check_name: "Transparency", article: "Art. 13", passed: true, detail: "Logged" }],
    });
    vi.mocked(checkGdprCompliance).mockResolvedValue({
      compliant: false,
      regulation: "GDPR",
      checks: [{ check_name: "Data minimisation", article: "Art. 5", passed: false, detail: "PII sent" }],
    });

    renderWithProviders(<CompliancePanel accessToken="token" logEntry={logEntry} />);

    expect(await screen.findByText("COMPLIANT")).toHaveClass("text-ok");
    expect(await screen.findByText("NON-COMPLIANT")).toHaveClass("text-err");
    expect(screen.queryByText("PII sent")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /GDPR/ }));

    expect(screen.getByRole("button", { name: /GDPR/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Data minimisation")).toBeInTheDocument();
    expect(screen.getByText("PII sent")).toBeInTheDocument();
  });

  it("shows a failed check as unavailable with its error", async () => {
    const user = userEvent.setup();
    vi.mocked(checkEuAiActCompliance).mockRejectedValue(new Error("endpoint down"));
    vi.mocked(checkGdprCompliance).mockResolvedValue({ compliant: true, regulation: "GDPR", checks: [] });

    renderWithProviders(<CompliancePanel accessToken="token" logEntry={logEntry} />);

    expect(await screen.findByText("UNAVAILABLE")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /EU AI Act/ }));
    expect(screen.getByText("endpoint down")).toHaveClass("text-err");
  });

  it("does not call the compliance endpoints without an access token", () => {
    renderWithProviders(<CompliancePanel accessToken={null} logEntry={logEntry} />);

    expect(checkEuAiActCompliance).not.toHaveBeenCalled();
    expect(checkGdprCompliance).not.toHaveBeenCalled();
  });
});
