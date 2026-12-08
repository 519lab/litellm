import * as useAuthorizedModule from "@/app/(dashboard)/hooks/useAuthorized";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../../../tests/test-utils";
import AllModelsTab from "./AllModelsTab";

const mockDelete = vi.fn().mockResolvedValue({});
const mockHealthCheck = vi.fn();
const mockPatch = vi.fn().mockResolvedValue({});
vi.mock("@/components/networking", () => ({
  modelDeleteCall: (...args: unknown[]) => mockDelete(...args),
  individualModelHealthCheckCall: (...args: unknown[]) => mockHealthCheck(...args),
  modelPatchUpdateCall: (...args: unknown[]) => mockPatch(...args),
}));

vi.mock("@/components/molecules/notifications_manager", () => ({
  default: { success: vi.fn(), fromBackend: vi.fn() },
}));

vi.mock("@/components/model_dashboard/ModelSettingsModal/ModelSettingsModal", () => ({ default: () => null }));

const mockInvalidate = vi.fn().mockResolvedValue(undefined);
vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  const client = { invalidateQueries: (...args: unknown[]) => mockInvalidate(...args) };
  return { ...actual, useQueryClient: () => client };
});

const mockUseModelsInfo = vi.fn();
vi.mock("../../hooks/models/useModels", () => ({
  useModelsInfo: (...args: unknown[]) => mockUseModelsInfo(...args),
}));

vi.mock("../../hooks/teams/useTeams", () => ({
  useTeams: () => ({ data: [], isLoading: false }),
}));

const mockUseLatestHealth = vi.fn();
vi.mock("@/components/TelemetryRail/useTelemetry", () => ({
  useLatestHealth: (enabled: boolean) => mockUseLatestHealth(enabled),
}));

const NOW = Date.parse("2026-12-07T12:00:00Z");

const dbModel = {
  model_name: "claude-haiku",
  provider: "anthropic",
  litellm_params: { model: "anthropic/claude-haiku-5-5", tpm: 200000 },
  model_info: {
    id: "db-1",
    db_model: true,
    input_cost_per_token: 0.0000008,
    max_input_tokens: 200000,
    created_by: "someone-else",
  },
};
const configModel = {
  model_name: "gpt-proof",
  provider: "openai",
  litellm_params: { model: "openai/gpt-5.1" },
  model_info: { id: "cfg-1", db_model: false },
};

const page = (data: unknown[], total = data.length, counts: Record<string, number> = { anthropic: 1, openai: 1 }) => ({
  data: {
    data,
    total_count: total,
    current_page: 1,
    total_pages: Math.ceil(total / 50),
    size: 50,
    provider_counts: counts,
  },
  isPending: false,
  isFetching: false,
  refetch: vi.fn(),
});

const auth = (userRole: string) => ({
  isLoading: false,
  isAuthorized: true,
  token: "t",
  accessToken: "access",
  userId: "user-1",
  userEmail: "u@example.com",
  userRole,
  premiumUser: false,
  disabledPersonalKeyCreation: false,
  showSSOBanner: false,
});

const props = {
  availableModelGroups: ["claude-haiku", "gpt-proof"],
  availableModelAccessGroups: ["fast"],
  setSelectedModelId: vi.fn(),
  setSelectedTeamId: vi.fn(),
};

const lastFilters = () => mockUseModelsInfo.mock.calls.at(-1)?.[7];
const lastPage = () => mockUseModelsInfo.mock.calls.at(-1)?.[0];
const rowFor = (name: string) => screen.getByText(name).closest("tr") as HTMLElement;

describe("AllModelsTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(useAuthorizedModule, "default").mockReturnValue(auth("Admin"));
    mockUseModelsInfo.mockReturnValue(page([dbModel, configModel]));
    mockUseLatestHealth.mockReturnValue({
      data: {
        latest_health_checks: {
          "db-1": { model_name: "claude-haiku", status: "healthy", checked_at: "2026-12-07T11:55:00Z" },
          "gpt-proof": { model_name: "gpt-proof", status: "unhealthy", checked_at: "2026-12-07T11:55:00Z" },
        },
      },
      dataUpdatedAt: NOW,
    });
  });

  it("asks for the first page with no scope filters by default", () => {
    renderWithProviders(<AllModelsTab {...props} />);

    expect(mockUseModelsInfo).toHaveBeenLastCalledWith(1, 50, undefined, undefined, undefined, undefined, undefined, {
      provider: undefined,
      accessGroup: undefined,
      model: undefined,
      directAccess: undefined,
    });
  });

  it("renders server rows with their server provider, per-million prices and context", () => {
    renderWithProviders(<AllModelsTab {...props} />);

    const row = rowFor("claude-haiku");
    expect(within(row).getByText("anthropic · anthropic/claude-haiku-5-5")).toBeInTheDocument();
    expect(within(row).getByText("$0.8")).toBeInTheDocument();
    expect(within(row).getByText("200K")).toBeInTheDocument();
    expect(within(row).getByText("200K tpm")).toBeInTheDocument();
  });

  it("filters by provider on the server and labels each chip with the server's count", () => {
    mockUseModelsInfo.mockReturnValue(page([dbModel], 1, { anthropic: 4, openai: 2 }));
    renderWithProviders(<AllModelsTab {...props} />);

    const chip = screen.getByRole("button", { name: /anthropic 4/ });
    expect(screen.getByRole("button", { name: /All providers 6/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(chip);

    expect(lastFilters()).toMatchObject({ provider: "anthropic" });
    expect(screen.getByRole("button", { name: /anthropic 4/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("moves to the next server page and back to the first when the provider changes", async () => {
    mockUseModelsInfo.mockReturnValue(page([dbModel, configModel], 120));
    renderWithProviders(<AllModelsTab {...props} />);

    fireEvent.click(screen.getByRole("button", { name: /next page/i }));
    await waitFor(() => expect(lastPage()).toBe(2));

    fireEvent.click(screen.getByRole("button", { name: /openai 1/ }));
    await waitFor(() => expect(lastPage()).toBe(1));
  });

  it("sorts on the server from the column headers", async () => {
    renderWithProviders(<AllModelsTab {...props} />);

    fireEvent.click(screen.getByTestId("sort-header-model"));
    await waitFor(() => expect(mockUseModelsInfo.mock.calls.at(-1)?.slice(5, 7)).toEqual(["model_name", "asc"]));

    fireEvent.click(screen.getByTestId("sort-header-input_cost"));
    await waitFor(() => expect(mockUseModelsInfo.mock.calls.at(-1)?.slice(5, 7)).toEqual(["costs", "desc"]));
    expect(screen.queryByTestId("sort-header-limits")).toBeNull();
  });

  it("shows each model's stored health to admins, matched by id and then by model name", () => {
    renderWithProviders(<AllModelsTab {...props} />);

    expect(mockUseLatestHealth).toHaveBeenLastCalledWith(true);
    expect(rowFor("claude-haiku").querySelector("[data-health]")).toHaveAttribute("data-health", "healthy");
    expect(rowFor("gpt-proof").querySelector("[data-health]")).toHaveAttribute("data-health", "unhealthy");
    expect(within(rowFor("claude-haiku")).getByText("Healthy · checked 5m ago")).toBeInTheDocument();
  });

  it("does not ask internal users' keys for health or offer Test", () => {
    vi.spyOn(useAuthorizedModule, "default").mockReturnValue(auth("Internal User"));
    renderWithProviders(<AllModelsTab {...props} />);

    expect(mockUseLatestHealth).toHaveBeenLastCalledWith(false);
    expect(document.querySelector("[data-health]")).toBeNull();
    expect(screen.queryByRole("button", { name: "Test" })).toBeNull();
  });

  it("tests one deployment, shows the outcome inline and refreshes stored health", async () => {
    mockHealthCheck.mockRejectedValue(
      new Error(JSON.stringify({ unhealthy_count: 1, unhealthy_endpoints: [{ error: "bad key\nstack" }] })),
    );
    renderWithProviders(<AllModelsTab {...props} />);

    fireEvent.click(within(rowFor("claude-haiku")).getByRole("button", { name: "Test" }));

    await waitFor(() => expect(within(rowFor("claude-haiku")).getByText("bad key")).toBeInTheDocument());
    expect(mockHealthCheck).toHaveBeenCalledWith("access", "db-1");
    expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ["get", "/health/latest"] });
  });

  it("keeps the rows mounted when a test result arrives", async () => {
    mockHealthCheck.mockResolvedValue({ healthy_count: 1, unhealthy_count: 0, unhealthy_endpoints: [] });
    renderWithProviders(<AllModelsTab {...props} />);
    const nameBefore = within(rowFor("claude-haiku")).getByText("claude-haiku");

    fireEvent.click(within(rowFor("claude-haiku")).getByRole("button", { name: "Test" }));

    await waitFor(() => expect(within(rowFor("claude-haiku")).getByText(/^OK · \d+ms$/)).toBeInTheDocument());
    expect(within(rowFor("claude-haiku")).getByText("claude-haiku")).toBe(nameBefore);
  });

  it("shows no health lights when stored health cannot be read", () => {
    mockUseLatestHealth.mockReturnValue({ data: undefined, dataUpdatedAt: 0, isError: true });
    renderWithProviders(<AllModelsTab {...props} />);

    expect(document.querySelector("[data-health]")).toBeNull();
  });

  it("deletes a database model after confirmation and refreshes the list", async () => {
    renderWithProviders(<AllModelsTab {...props} />);

    fireEvent.click(within(rowFor("claude-haiku")).getByRole("button", { name: "Delete model" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith("access", "db-1"));
    expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ["models", "list"] });
  });

  it("does not let anyone delete a config model", () => {
    renderWithProviders(<AllModelsTab {...props} />);

    expect(within(rowFor("gpt-proof")).getByRole("button", { name: "Delete model" })).toBeDisabled();
    expect(within(rowFor("claude-haiku")).getByRole("button", { name: "Delete model" })).toBeEnabled();
  });

  it("does not let a non-admin delete a model someone else created", () => {
    vi.spyOn(useAuthorizedModule, "default").mockReturnValue(auth("Internal User"));
    renderWithProviders(<AllModelsTab {...props} />);

    expect(within(rowFor("claude-haiku")).getByRole("button", { name: "Delete model" })).toBeDisabled();
  });

  it("opens a model from its row and its id", () => {
    renderWithProviders(<AllModelsTab {...props} />);

    fireEvent.click(screen.getByText("claude-haiku"));
    expect(props.setSelectedModelId).toHaveBeenCalledWith("db-1");
  });
});
