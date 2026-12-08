import { act, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders, screen, waitFor } from "../../../tests/test-utils";
import CreateKey from "./create_key_button";
import {
  defaultProps,
  formMock,
  mockKeyCreateCall,
  radioGroupValueRef,
  resetHarness,
  setAuthorizedState,
  setFieldsValueMock,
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

  it("should render the CreateKey component", () => {
    renderWithProviders(<CreateKey {...defaultProps} />);
    expect(screen.getByRole("button", { name: "Create key" })).toHaveAttribute("data-testid", "create-key-button");
  });

  it("should display 'AI APIs' label for the llm_api key type option", async () => {
    renderWithProviders(<CreateKey {...defaultProps} />);

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Create key" }));
    });

    await waitFor(() => {
      expect(screen.getByText("AI APIs")).toBeInTheDocument();
      expect(screen.queryByText("LLM API")).not.toBeInTheDocument();
    });
  });

  it("should include access_group_ids in keyCreateCall payload when access groups are selected", async () => {
    renderWithProviders(<CreateKey {...defaultProps} />);

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Create key" }));
    });

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Optional Settings" }));
    });

    await waitFor(() => {
      expect(screen.getByTestId("access-group-selector")).toBeInTheDocument();
    });

    act(() => {
      fireEvent.change(screen.getByTestId("access-group-selector"), { target: { value: "ag-1,ag-2" } });
      formMock.setFieldValue("key_alias", "Test Key");
    });

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Create Key" }));
    });

    await waitFor(() => {
      expect(mockKeyCreateCall).toHaveBeenCalled();
      const formValues = mockKeyCreateCall.mock.calls[0][2];
      expect(formValues).toHaveProperty("access_group_ids");
      expect(formValues.access_group_ids).toEqual(["ag-1", "ag-2"]);
    });
  });

  it("should prefill models when provided without team_id", async () => {
    renderWithProviders(
      <CreateKey
        {...defaultProps}
        autoOpenCreate={true}
        prefillData={{
          models: ["gpt-4"],
        }}
      />,
    );

    await waitFor(() => {
      expect(setFieldsValueMock).toHaveBeenCalledWith({ models: ["gpt-4"] });
    });
  });

  it("should prefill team_id when it exists in teams", async () => {
    renderWithProviders(
      <CreateKey
        {...defaultProps}
        teams={[{ team_id: "team-1", models: [] } as any]}
        autoOpenCreate={true}
        prefillData={{ team_id: "team-1" }}
      />,
    );

    await waitFor(() => {
      expect(setFieldsValueMock).toHaveBeenCalledWith({ team_id: "team-1" });
    });
  });

  it("should ignore team_id when it does not exist in teams", async () => {
    renderWithProviders(
      <CreateKey
        {...defaultProps}
        teams={[{ team_id: "team-1", models: [] } as any]}
        autoOpenCreate={true}
        prefillData={{ team_id: "team-404", key_alias: "example-key" }}
      />,
    );

    await waitFor(() => {
      expect(setFieldsValueMock).toHaveBeenCalledWith({ key_alias: "example-key" });
    });

    expect(setFieldsValueMock).not.toHaveBeenCalledWith({ team_id: "team-404" });
  });

  it('should fall back to "you" when owned_by is another_user for non-admin', async () => {
    setAuthorizedState({ userRole: "Internal User" });

    renderWithProviders(
      <CreateKey
        {...defaultProps}
        autoOpenCreate={true}
        prefillData={{ owned_by: "another_user", key_alias: "example-key" }}
      />,
    );

    await waitFor(() => {
      expect(setFieldsValueMock).toHaveBeenCalledWith({ key_alias: "example-key" });
    });

    expect(radioGroupValueRef.current).toBe("you");
  });

  it("should apply owned_by another_user for admin", async () => {
    renderWithProviders(
      <CreateKey {...defaultProps} autoOpenCreate={true} prefillData={{ owned_by: "another_user" }} />,
    );

    await waitFor(() => {
      expect(radioGroupValueRef.current).toBe("another_user");
    });
  });

  it("should prefill key_type when provided", async () => {
    renderWithProviders(<CreateKey {...defaultProps} autoOpenCreate={true} prefillData={{ key_type: "management" }} />);

    await waitFor(() => {
      expect(setFieldsValueMock).toHaveBeenCalledWith({ key_type: "management" });
    });
  });
});
