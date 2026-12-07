import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import useTeams from "@/app/(dashboard)/hooks/useTeams";
import { renderWithProviders } from "../../../tests/test-utils";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KeyResponse, Team } from "../key_team_helpers/key_list";
import { keyDeleteCall, keyUpdateCall } from "../networking";
import { QueryClient } from "@tanstack/react-query";
import KeyInfoView from "./key_info_view";

const editViewMocks = vi.hoisted(() => ({
  onSubmit: undefined as ((v: Record<string, any>) => Promise<void>) | undefined,
}));

vi.mock("./key_edit_view", () => ({
  KeyEditView: ({ onSubmit }: { onSubmit: (v: Record<string, any>) => Promise<void> }) => {
    editViewMocks.onSubmit = onSubmit;
    return <div data-testid="key-edit-view-stub" />;
  },
}));

vi.mock("@/app/(dashboard)/hooks/useTeams", () => ({
  default: vi.fn(),
}));

vi.mock("@/app/(dashboard)/hooks/useAuthorized", () => ({
  default: vi.fn(),
}));

vi.mock("@/app/(dashboard)/hooks/projects/useProjects", () => ({
  useProjects: vi.fn().mockReturnValue({ data: [], isLoading: false }),
}));

vi.mock("../networking", () => ({
  keyDeleteCall: vi.fn().mockResolvedValue({}),
  keyUpdateCall: vi.fn().mockResolvedValue({}),
  getPolicyInfoWithGuardrails: vi.fn().mockResolvedValue({
    resolved_guardrails: ["guardrail-1", "guardrail-2"],
  }),
}));

const mockResetKeySpendMutate = vi.fn();
vi.mock("@/app/(dashboard)/hooks/keys/useResetKeySpend", () => ({
  useResetKeySpend: vi.fn(() => ({
    mutate: mockResetKeySpendMutate,
    isPending: false,
  })),
}));

vi.mock("@/utils/dataUtils", () => ({
  copyToClipboard: vi.fn().mockResolvedValue(true),
  formatNumberWithCommas: vi.fn((value: number, decimals?: number) => {
    return value.toFixed(decimals ?? 2);
  }),
}));
import { MOCK_KEY_DATA, baseUseAuthorizedMock } from "./key_info/keyInfoViewTestFixtures";

describe("KeyInfoView actions", () => {
  beforeEach(() => {
    vi.mocked(useTeams).mockReturnValue({
      teams: [],
      setTeams: vi.fn(),
    });
  });

  describe("Reset Spend button visibility", () => {
    it("should show Reset Spend button for proxy admin", async () => {
      vi.mocked(useTeams).mockReturnValue({ teams: [], setTeams: vi.fn() });
      vi.mocked(useAuthorized).mockReturnValue({
        ...baseUseAuthorizedMock,
        userId: "proxy-admin-user",
        userRole: "proxy_admin",
      });

      renderWithProviders(
        <KeyInfoView
          keyData={MOCK_KEY_DATA}
          onClose={() => {}}
          keyId={"test-key-id"}
          onKeyDataUpdate={() => {}}
          teams={[]}
        />,
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /reset spend/i })).toBeInTheDocument();
      });
    });

    it("should show Reset Spend button for team admin of key's team", async () => {
      const teamId = "test-team-id";
      const teamAdminUserId = "team-admin-user";
      const mockTeam: Team = {
        team_id: teamId,
        team_alias: "Test Team",
        models: [],
        max_budget: null,
        budget_duration: null,
        tpm_limit: null,
        rpm_limit: null,
        organization_id: "org-1",
        created_at: "2025-01-01T00:00:00Z",
        keys: [],
        members_with_roles: [{ user_id: teamAdminUserId, role: "admin" }],
        spend: 0,
      };

      vi.mocked(useTeams).mockReturnValue({ teams: [mockTeam], setTeams: vi.fn() });
      vi.mocked(useAuthorized).mockReturnValue({
        ...baseUseAuthorizedMock,
        userId: teamAdminUserId,
        userRole: "user",
      });

      const keyData = { ...MOCK_KEY_DATA, team_id: teamId, user_id: "other-user-id" };
      renderWithProviders(
        <KeyInfoView
          keyData={keyData}
          onClose={() => {}}
          keyId={"test-key-id"}
          onKeyDataUpdate={() => {}}
          teams={[]}
        />,
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /reset spend/i })).toBeInTheDocument();
      });
    });

    it("should not show Reset Spend button for regular key owner", async () => {
      vi.mocked(useTeams).mockReturnValue({ teams: [], setTeams: vi.fn() });
      vi.mocked(useAuthorized).mockReturnValue({
        ...baseUseAuthorizedMock,
        userId: "owner-user-id",
        userRole: "user",
      });

      const keyData = { ...MOCK_KEY_DATA, user_id: "owner-user-id" };
      renderWithProviders(
        <KeyInfoView
          keyData={keyData}
          onClose={() => {}}
          keyId={"test-key-id"}
          onKeyDataUpdate={() => {}}
          teams={[]}
        />,
      );

      await waitFor(() => {
        expect(screen.queryByRole("button", { name: /reset spend/i })).not.toBeInTheDocument();
      });
    });
  });

  describe("Reset Spend modal flow", () => {
    it("should open confirmation modal when Reset Spend is clicked", async () => {
      vi.mocked(useTeams).mockReturnValue({ teams: [], setTeams: vi.fn() });
      vi.mocked(useAuthorized).mockReturnValue({
        ...baseUseAuthorizedMock,
        userId: "proxy-admin-user",
        userRole: "proxy_admin",
      });

      renderWithProviders(
        <KeyInfoView
          keyData={MOCK_KEY_DATA}
          onClose={() => {}}
          keyId={"test-key-id"}
          onKeyDataUpdate={() => {}}
          teams={[]}
        />,
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /reset spend/i })).toBeInTheDocument();
      });

      await userEvent.click(screen.getByRole("button", { name: /reset spend/i }));

      await waitFor(() => {
        expect(screen.getByText("Reset Key Spend")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /^reset$/i })).toBeInTheDocument();
      });
    });

    it("should call mutate with token on confirm", async () => {
      vi.mocked(useTeams).mockReturnValue({ teams: [], setTeams: vi.fn() });
      vi.mocked(useAuthorized).mockReturnValue({
        ...baseUseAuthorizedMock,
        userId: "proxy-admin-user",
        userRole: "proxy_admin",
      });

      const keyDataWithSpend = { ...MOCK_KEY_DATA, spend: 5.0 };
      renderWithProviders(
        <KeyInfoView
          keyData={keyDataWithSpend}
          onClose={() => {}}
          keyId={"test-key-id"}
          onKeyDataUpdate={() => {}}
          teams={[]}
        />,
      );

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /reset spend/i })).toBeInTheDocument();
      });

      await userEvent.click(screen.getByRole("button", { name: /reset spend/i }));

      await waitFor(() => {
        expect(screen.getByText("Reset Key Spend")).toBeInTheDocument();
      });

      // Click the confirm button in the modal
      await userEvent.click(screen.getByRole("button", { name: /^reset$/i }));

      await waitFor(() => {
        expect(mockResetKeySpendMutate).toHaveBeenCalledWith(
          MOCK_KEY_DATA.token,
          expect.objectContaining({ onSuccess: expect.any(Function), onError: expect.any(Function) }),
        );
      });
    });
  });

  describe("premium metadata payload normalization", () => {
    const enterEditMode = async (keyData: KeyResponse) => {
      vi.mocked(useAuthorized).mockReturnValue({
        ...baseUseAuthorizedMock,
        userId: "proxy-admin-user",
        userRole: "proxy_admin",
      });
      renderWithProviders(
        <KeyInfoView keyData={keyData} onClose={() => {}} keyId="test-key-id" onKeyDataUpdate={() => {}} teams={[]} />,
      );
      await userEvent.click(screen.getByRole("tab", { name: /settings/i }));
      await userEvent.click(screen.getByRole("button", { name: /edit settings/i }));
      await waitFor(() => expect(editViewMocks.onSubmit).toBeDefined());
    };

    beforeEach(() => {
      editViewMocks.onSubmit = undefined;
      vi.mocked(keyUpdateCall).mockClear();
      vi.mocked(keyUpdateCall).mockResolvedValue({});
    });

    it("should drop an empty policies field when the key previously had no policies", async () => {
      // Reproduces the real bug: after a successful /key/update, the response echoes
      // top-level `policies: []` into client state. Without stripping, the next save
      // resends `[]` and trips the premium gate in prepare_metadata_fields.
      const keyData: KeyResponse = {
        ...MOCK_KEY_DATA,
        user_id: "proxy-admin-user",
        metadata: {},
        policies: [],
      } as KeyResponse;

      await enterEditMode(keyData);
      await editViewMocks.onSubmit!({ key: keyData.token, token: keyData.token, policies: [] });

      expect(keyUpdateCall).toHaveBeenCalledWith(
        expect.anything(),
        expect.not.objectContaining({ policies: expect.anything() }),
      );
    });

    it("should keep an empty policies field when the key previously had policies set", async () => {
      // Premium users must still be able to clear existing policies by sending `[]`.
      const keyData: KeyResponse = {
        ...MOCK_KEY_DATA,
        user_id: "proxy-admin-user",
        metadata: { policies: ["existing-policy"] },
        policies: ["existing-policy"],
      } as KeyResponse;

      await enterEditMode(keyData);
      await editViewMocks.onSubmit!({ key: keyData.token, token: keyData.token, policies: [] });

      expect(keyUpdateCall).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ policies: [] }));
    });

    it("should keep an empty policies field when the previous value lives only at the top level of keyData", async () => {
      // Defensive: some premium fields may be present at the top level but not
      // mirrored into metadata. A genuine clear must still be forwarded.
      const keyData: KeyResponse = {
        ...MOCK_KEY_DATA,
        user_id: "proxy-admin-user",
        metadata: {},
        policies: ["existing-policy"],
      } as KeyResponse;

      await enterEditMode(keyData);
      await editViewMocks.onSubmit!({ key: keyData.token, token: keyData.token, policies: [] });

      expect(keyUpdateCall).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ policies: [] }));
    });
  });

  describe("delete flow", () => {
    it("invalidates the keys list query after a successful delete so active filters survive (LIT-4080)", async () => {
      const invalidateSpy = vi.spyOn(QueryClient.prototype, "invalidateQueries");
      vi.mocked(useAuthorized).mockReturnValue({
        ...baseUseAuthorizedMock,
        userId: "proxy-admin-user",
        userRole: "proxy_admin",
      });

      renderWithProviders(
        <KeyInfoView
          keyData={MOCK_KEY_DATA}
          onClose={() => {}}
          keyId="test-key-id"
          onKeyDataUpdate={() => {}}
          teams={[]}
        />,
      );

      await userEvent.click(await screen.findByRole("button", { name: /delete key/i }));

      const confirmInput = await screen.findByPlaceholderText(MOCK_KEY_DATA.key_alias);
      await userEvent.type(confirmInput, MOCK_KEY_DATA.key_alias);
      await userEvent.click(screen.getByRole("button", { name: /^delete$/i }));

      await waitFor(() => {
        expect(keyDeleteCall).toHaveBeenCalledWith("test-token", MOCK_KEY_DATA.token);
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["keys", "list"] });
      });

      invalidateSpy.mockRestore();
    });
  });
});
