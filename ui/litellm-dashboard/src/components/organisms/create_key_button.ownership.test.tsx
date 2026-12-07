import { act, fireEvent, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders, screen, waitFor } from "../../../tests/test-utils";
import { Team } from "../key_team_helpers/key_list";
import { userFilterUICall } from "../networking";
import CreateKey from "./create_key_button";
import {
  defaultProps,
  formStateRef,
  resetHarness,
  setAuthorizedState,
  teamDropdownTeamsRef,
} from "./create_key/createKeyTestHarness";

vi.mock(
  "@/app/(dashboard)/hooks/useAuthorized",
  async () => (await import("./create_key/createKeyTestHarness")).useAuthorizedModule,
);
vi.mock(
  "@/app/(dashboard)/hooks/keys/useKeys",
  async () => (await import("./create_key/createKeyTestHarness")).useKeysModule,
);
vi.mock("@ant-design/icons", async () => (await import("./create_key/createKeyTestHarness")).antdIconsModule);
vi.mock(
  "react-copy-to-clipboard",
  async () => (await import("./create_key/createKeyTestHarness")).copyToClipboardModule,
);
vi.mock("antd", async () => (await import("./create_key/createKeyTestHarness")).antdModule);
vi.mock("../networking", async () => (await import("./create_key/createKeyTestHarness")).networkingModule);
vi.mock(
  "../molecules/notifications_manager",
  async () => (await import("./create_key/createKeyTestHarness")).notificationsManagerModule,
);
vi.mock("../agent_management/AgentSelector", () => ({ default: () => null }));
vi.mock("../common_components/budget_duration_dropdown", () => ({ default: () => null }));
vi.mock("../common_components/check_openapi_schema", () => ({ default: () => null }));
vi.mock("../common_components/KeyLifecycleSettings", () => ({ default: () => null }));
vi.mock("../common_components/ModelAliasManager", () => ({ default: () => null }));
vi.mock("../common_components/PassThroughRoutesSelector", () => ({ default: () => null }));
vi.mock("../common_components/PremiumLoggingSettings", () => ({ default: () => null }));
vi.mock("../common_components/RateLimitTypeFormItem", () => ({ default: () => null }));
vi.mock("../common_components/RouterSettingsAccordion", () => ({ default: () => null }));
vi.mock(
  "@/app/(dashboard)/hooks/teams/useTeams",
  async () => (await import("./create_key/createKeyTestHarness")).useTeamsModule,
);
vi.mock(
  "../common_components/team_dropdown",
  async () => (await import("./create_key/createKeyTestHarness")).teamDropdownModule,
);
vi.mock("../CreateUserButton", async () => (await import("./create_key/createKeyTestHarness")).createUserButtonModule);
vi.mock("../mcp_server_management/MCPServerSelector", () => ({ default: () => null }));
vi.mock("../mcp_server_management/MCPToolPermissions", () => ({ default: () => null }));
vi.mock("../shared/numerical_input", () => ({ default: () => null }));
vi.mock("../vector_store_management/VectorStoreSelector", () => ({ default: () => null }));
vi.mock("../key_team_helpers/fetch_available_models_team_key", async () => {
  const actual = await vi.importActual("../key_team_helpers/fetch_available_models_team_key");
  return {
    ...actual,
    getModelDisplayName: (model: string) => model,
  };
});
vi.mock(
  "@/app/(dashboard)/hooks/tags/useTags",
  async () => (await import("./create_key/createKeyTestHarness")).useTagsModule,
);
vi.mock(
  "@/app/(dashboard)/hooks/projects/useProjects",
  async () => (await import("./create_key/createKeyTestHarness")).useProjectsModule,
);
vi.mock(
  "@/app/(dashboard)/hooks/organizations/useOrganizations",
  async () => (await import("./create_key/createKeyTestHarness")).useOrganizationsModule,
);
vi.mock(
  "../common_components/OrganizationDropdown",
  async () => (await import("./create_key/createKeyTestHarness")).organizationDropdownModule,
);
vi.mock(
  "../common_components/ProjectDropdown",
  async () => (await import("./create_key/createKeyTestHarness")).projectDropdownModule,
);
vi.mock(
  "../common_components/AccessGroupSelector",
  async () => (await import("./create_key/createKeyTestHarness")).accessGroupSelectorModule,
);

describe("CreateKey", () => {
  beforeEach(() => {
    resetHarness();
  });

  describe("organization dropdown", () => {
    it("should render the organization dropdown when modal is open", async () => {
      renderWithProviders(<CreateKey {...defaultProps} />);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Create key" }));
      });

      await waitFor(() => {
        expect(screen.getByTestId("org-dropdown")).toBeInTheDocument();
      });
    });

    it("should disable the organization dropdown for non-admin users", async () => {
      setAuthorizedState({ userRole: "Internal User" });

      renderWithProviders(<CreateKey {...defaultProps} />);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Create key" }));
      });

      await waitFor(() => {
        expect(screen.getByTestId("org-dropdown")).toBeDisabled();
      });
    });

    it("should enable the organization dropdown for admin users", async () => {
      setAuthorizedState({ userRole: "Admin" });

      renderWithProviders(<CreateKey {...defaultProps} />);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Create key" }));
      });

      await waitFor(() => {
        expect(screen.getByTestId("org-dropdown")).not.toBeDisabled();
      });
    });

    it("should render team dropdown alongside organization dropdown", async () => {
      const teamsWithOrg = [{ team_id: "team-1", team_alias: "Team Alpha", organization_id: "org-1", models: [] }];

      renderWithProviders(<CreateKey {...defaultProps} teams={teamsWithOrg as any} />);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Create key" }));
      });

      await waitFor(() => {
        expect(screen.getByTestId("org-dropdown")).toBeInTheDocument();
        expect(screen.getByTestId("team-dropdown")).toBeInTheDocument();
      });
    });

    it("should set organization_id in form state when org is selected", async () => {
      renderWithProviders(<CreateKey {...defaultProps} />);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Create key" }));
      });

      await waitFor(() => {
        expect(screen.getByTestId("org-dropdown")).toBeInTheDocument();
      });

      act(() => {
        fireEvent.change(screen.getByTestId("org-dropdown"), { target: { value: "org-1" } });
      });

      expect(formStateRef.current["organization_id"]).toBe("org-1");
    });
  });

  describe("models dropdown team gating", () => {
    const getModelsSelect = async (): Promise<HTMLElement> => {
      return waitFor(() => {
        const element = document.querySelector('select[placeholder="Select models"]');
        expect(element).toBeTruthy();
        return element as HTMLElement;
      });
    };

    it("should offer all-proxy-models but not all-team-models when no team is selected", async () => {
      renderWithProviders(<CreateKey {...defaultProps} />);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Create key" }));
      });

      const modelsSelect = await getModelsSelect();

      await waitFor(() => {
        expect(within(modelsSelect).getByText("gpt-4")).toBeInTheDocument();
      });

      expect(within(modelsSelect).getByText("All Proxy Models")).toBeInTheDocument();
      expect(within(modelsSelect).queryByText("All Team Models")).not.toBeInTheDocument();
    });

    it("should offer all-team-models but hide all-proxy-models when a team is selected", async () => {
      teamDropdownTeamsRef.current = [
        { team_id: "team-1", team_alias: "Team One", models: ["all-proxy-models", "team-model-1"] },
      ];

      renderWithProviders(<CreateKey {...defaultProps} teams={teamDropdownTeamsRef.current as unknown as Team[]} />);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Create key" }));
      });

      await waitFor(() => {
        expect(screen.getByTestId("team-dropdown")).toBeInTheDocument();
      });

      act(() => {
        fireEvent.change(screen.getByTestId("team-dropdown"), { target: { value: "team-1" } });
      });

      const modelsSelect = await getModelsSelect();

      await waitFor(() => {
        expect(within(modelsSelect).getByText("team-model-1")).toBeInTheDocument();
      });

      expect(within(modelsSelect).getByText("All Team Models")).toBeInTheDocument();
      expect(within(modelsSelect).queryByText("All Proxy Models")).not.toBeInTheDocument();
      expect(within(modelsSelect).queryByText("all-proxy-models")).not.toBeInTheDocument();
    });
  });

  describe("user search debounce", () => {
    const mockUserFilterUICall = vi.mocked(userFilterUICall);

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.runOnlyPendingTimers();
      vi.useRealTimers();
    });

    const renderUserSearch = () => {
      const view = renderWithProviders(
        <CreateKey {...defaultProps} autoOpenCreate={true} prefillData={{ owned_by: "another_user" }} />,
      );
      return { input: screen.getByTestId("select-search-input"), unmount: view.unmount };
    };

    it("should not fire the search before the wait elapses", () => {
      const { input } = renderUserSearch();

      act(() => {
        fireEvent.change(input, { target: { value: "alice" } });
      });

      expect(mockUserFilterUICall).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(299);
      });

      expect(mockUserFilterUICall).not.toHaveBeenCalled();
    });

    it("should fire exactly one search carrying the last value after the wait", async () => {
      const { input } = renderUserSearch();

      act(() => {
        fireEvent.change(input, { target: { value: "a" } });
        vi.advanceTimersByTime(100);
        fireEvent.change(input, { target: { value: "al" } });
        vi.advanceTimersByTime(100);
        fireEvent.change(input, { target: { value: "alice" } });
      });

      expect(mockUserFilterUICall).not.toHaveBeenCalled();

      await act(async () => {
        vi.advanceTimersByTime(300);
      });

      expect(mockUserFilterUICall).toHaveBeenCalledTimes(1);
      const params = mockUserFilterUICall.mock.calls[0][1] as URLSearchParams;
      expect(params.get("user_email")).toBe("alice");
    });

    it("should fire nothing when unmounted mid-wait", () => {
      const { input, unmount } = renderUserSearch();

      act(() => {
        fireEvent.change(input, { target: { value: "alice" } });
      });

      unmount();

      act(() => {
        vi.advanceTimersByTime(1000);
      });

      expect(mockUserFilterUICall).not.toHaveBeenCalled();
    });
  });

  describe("tags dropdown", () => {
    it("should populate tags dropdown with options from useTags hook", async () => {
      renderWithProviders(<CreateKey {...defaultProps} />);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Create key" }));
      });

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Optional Settings" }));
      });

      await waitFor(() => {
        expect(screen.getByText("production")).toBeInTheDocument();
        expect(screen.getByText("staging")).toBeInTheDocument();
      });
    });
  });
});
