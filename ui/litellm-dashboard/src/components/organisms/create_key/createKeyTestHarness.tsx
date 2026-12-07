import React from "react";
import { vi } from "vitest";

type FormValues = Record<string, unknown>;
type HarnessTeam = { team_id: string; team_alias: string; models: string[] };
type AuthorizedState = { accessToken: string; userId: string; userRole: string; premiumUser: boolean };

const defaultAuthorizedState: AuthorizedState = {
  accessToken: "test-token",
  userId: "test-user-id",
  userRole: "Admin",
  premiumUser: false,
};

const authorizedRef = { current: { ...defaultAuthorizedState } };

export const formStateRef = { current: {} as FormValues };
export const radioGroupValueRef = { current: null as string | null };
export const teamDropdownTeamsRef = { current: [] as HarnessTeam[] };

export const mockKeyCreateCall = vi.fn().mockResolvedValue({
  key: "test-api-key",
  soft_budget: null,
});

export const formMock = {
  setFieldsValue: vi.fn((values: FormValues) => {
    Object.assign(formStateRef.current, values);
  }),
  setFieldValue: vi.fn((name: string, value: unknown) => {
    formStateRef.current[name] = value;
  }),
  getFieldValue: vi.fn((name: string) => formStateRef.current[name]),
  resetFields: vi.fn(() => {
    formStateRef.current = {};
  }),
};

export const setFieldsValueMock = formMock.setFieldsValue;

export const defaultProps = {
  team: null,
  teams: [],
  data: [],
  addKey: vi.fn(),
};

export const setAuthorizedState = (overrides: Partial<AuthorizedState>) => {
  authorizedRef.current = { ...defaultAuthorizedState, ...overrides };
};

export const resetHarness = () => {
  vi.clearAllMocks();
  if (typeof window !== "undefined" && window.localStorage && typeof window.localStorage.clear === "function") {
    window.localStorage.clear();
  }
  authorizedRef.current = { ...defaultAuthorizedState };
  radioGroupValueRef.current = null;
  formStateRef.current = {};
  teamDropdownTeamsRef.current = [
    { team_id: "team-1", team_alias: "Team One", models: [] },
    { team_id: "team-2", team_alias: "Team Two", models: [] },
  ];
  mockKeyCreateCall.mockResolvedValue({
    key: "test-api-key",
    soft_budget: null,
  });
};

export const useAuthorizedModule = { default: () => authorizedRef.current };

export const useKeysModule = { keyKeys: { lists: () => ["keys"] } };

export const antdIconsModule = { InfoCircleOutlined: () => null };

type PassThroughProps = Record<string, unknown> & { children?: React.ReactNode };

export const copyToClipboardModule = {
  CopyToClipboard: ({ children }: { children: React.ReactNode }) => children,
};

const getValueFromEvent = (event: unknown): unknown => {
  if (typeof event !== "object" || event === null || !("target" in event)) {
    return event;
  }
  const target = event.target as HTMLInputElement;
  return target.type === "checkbox" ? target.checked : target.value;
};

function Form({ children, onFinish, ...props }: PassThroughProps & { onFinish?: (values: FormValues) => void }) {
  return React.createElement(
    "form",
    {
      ...props,
      onSubmit: (event: React.FormEvent) => {
        event.preventDefault();
        onFinish?.({ ...formStateRef.current });
      },
    },
    children,
  );
}

Form.Item = function FormItem({ children, name }: { children?: React.ReactNode; name?: string }) {
  if (!name || !React.isValidElement(children)) {
    return React.createElement(React.Fragment, null, children);
  }

  return React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
    value: formStateRef.current[name],
    onChange: (event: unknown) => {
      formStateRef.current[name] = getValueFromEvent(event);
    },
  });
};

Form.useForm = () => [formMock];

Form.useWatch = (name: string) => formStateRef.current[name];

function Select({
  children,
  onChange,
  onSearch,
  options,
  ...props
}: PassThroughProps & {
  onChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  options?: Array<{ value: string; label: string }>;
}) {
  const select = React.createElement(
    "select",
    {
      ...props,
      onChange: (event: React.ChangeEvent<HTMLSelectElement>) => onChange?.(event.target.value),
    },
    children,
    options?.map((opt) => React.createElement("option", { key: opt.value, value: opt.value }, opt.label)),
  );

  if (!onSearch) {
    return select;
  }

  return React.createElement(
    React.Fragment,
    null,
    React.createElement("input", {
      "data-testid": "select-search-input",
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => onSearch(event.target.value),
    }),
    select,
  );
}

Select.Option = function SelectOption({ children, ...props }: PassThroughProps) {
  return React.createElement("option", props, children);
};

function Input(props: PassThroughProps) {
  return React.createElement("input", props);
}
Input.Password = function InputPassword(props: PassThroughProps) {
  return React.createElement("input", { ...props, type: "password" });
};
Input.TextArea = function InputTextArea(props: PassThroughProps) {
  return React.createElement("textarea", props);
};

const Modal = ({ children, open }: { children?: React.ReactNode; open?: boolean }) =>
  open ? React.createElement("div", null, children) : null;

function Radio({ children, ...props }: PassThroughProps) {
  return React.createElement("div", props, children);
}

Radio.Group = function RadioGroup({ children, value }: { children?: React.ReactNode; value?: string }) {
  radioGroupValueRef.current = value ?? null;
  return React.createElement("div", null, children);
};

const Switch = (props: PassThroughProps) => React.createElement("input", { ...props, type: "checkbox" });
const Tag = ({ children }: { children?: React.ReactNode }) => React.createElement("span", null, children);
const Tooltip = ({ children }: { children?: React.ReactNode }) => React.createElement(React.Fragment, null, children);

const Button = ({ children, htmlType, ...props }: PassThroughProps & { htmlType?: string; type?: string }) =>
  React.createElement("button", { ...props, type: htmlType ?? props.type }, children);

function Typography({ children, ...props }: PassThroughProps) {
  return React.createElement("div", props, children);
}
Typography.Text = function TypographyText({ children, ...props }: PassThroughProps) {
  return React.createElement("span", props, children);
};
Typography.Paragraph = function TypographyParagraph({ children, ...props }: PassThroughProps) {
  return React.createElement("p", props, children);
};
Typography.Title = function TypographyTitle({ children, ...props }: PassThroughProps) {
  return React.createElement("h1", props, children);
};

export const antdModule = {
  Button,
  Form,
  Input,
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
  Modal,
  Radio,
  Select,
  Switch,
  Tag,
  Tooltip,
  Typography,
};

export const networkingModule = {
  keyCreateCall: mockKeyCreateCall,
  modelAvailableCall: vi.fn().mockResolvedValue({ data: [{ id: "gpt-4" }] }),
  getGuardrailsList: vi.fn().mockResolvedValue({ guardrails: [] }),
  getPoliciesList: vi.fn().mockResolvedValue({ policies: [] }),
  getPromptsList: vi.fn().mockResolvedValue({ prompts: [] }),
  proxyBaseUrl: "http://localhost:4000",
  getPossibleUserRoles: vi.fn().mockResolvedValue({
    Admin: { ui_label: "Admin" },
    User: { ui_label: "User" },
  }),
  userFilterUICall: vi.fn().mockResolvedValue([]),
  keyCreateServiceAccountCall: vi.fn().mockResolvedValue({
    key: "test-service-account-key",
    soft_budget: null,
  }),
  fetchMCPAccessGroups: vi.fn().mockResolvedValue([]),
  getAgentsList: vi.fn().mockResolvedValue({ agents: [] }),
};

export const notificationsManagerModule = {
  default: {
    success: vi.fn(),
    fromBackend: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    clear: vi.fn(),
  },
};

export const useTeamsModule = {
  useInfiniteTeams: () => ({
    data: {
      pages: [
        {
          teams: [
            { team_id: "team-1", team_alias: "Team One" },
            { team_id: "team-2", team_alias: "Team Two" },
          ],
          total: 2,
          page: 1,
          page_size: 50,
          total_pages: 1,
        },
      ],
    },
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  }),
};

export const teamDropdownModule = {
  default: ({ onTeamSelect, disabled }: { onTeamSelect?: (team: HarnessTeam | null) => void; disabled?: boolean }) => (
    <select
      data-testid="team-dropdown"
      disabled={disabled}
      onChange={(e) =>
        onTeamSelect?.(teamDropdownTeamsRef.current.find((team) => team.team_id === e.target.value) ?? null)
      }
    >
      <option value="">Select team</option>
      {teamDropdownTeamsRef.current.map((team) => (
        <option key={team.team_id} value={team.team_id}>
          {team.team_alias}
        </option>
      ))}
    </select>
  ),
};

export const createUserButtonModule = { CreateUserButton: () => null };

export const useTagsModule = {
  useTags: vi.fn().mockReturnValue({
    data: [
      { name: "production", description: "Prod tag", models: [], created_at: "2026-01-01", updated_at: "2026-01-01" },
      { name: "staging", description: "Staging tag", models: [], created_at: "2026-01-01", updated_at: "2026-01-01" },
    ],
    isLoading: false,
  }),
};

export const useProjectsModule = {
  useProjects: vi.fn().mockReturnValue({ data: [], isLoading: false }),
};

export const useOrganizationsModule = {
  useOrganizations: vi.fn().mockReturnValue({
    data: [
      { organization_id: "org-1", organization_alias: "Engineering" },
      { organization_id: "org-2", organization_alias: "Sales" },
    ],
    isLoading: false,
  }),
};

export const organizationDropdownModule = {
  default: ({ value, onChange, disabled }: { value?: string; onChange?: (v: string) => void; disabled?: boolean }) => (
    <select
      data-testid="org-dropdown"
      disabled={disabled}
      value={value || ""}
      onChange={(e) => onChange?.(e.target.value)}
    >
      <option value="">Select org</option>
      <option value="org-1">Engineering</option>
      <option value="org-2">Sales</option>
    </select>
  ),
};

export const projectDropdownModule = {
  default: ({ value, onChange }: { value?: string; onChange?: (v: string) => void }) => (
    <input data-testid="project-dropdown" value={value || ""} onChange={(e) => onChange?.(e.target.value)} />
  ),
};

export const accessGroupSelectorModule = {
  default: ({ value = [], onChange }: { value?: string[]; onChange?: (v: string[]) => void }) => (
    <input
      data-testid="access-group-selector"
      value={Array.isArray(value) ? value.join(",") : ""}
      onChange={(event) => onChange?.(event.target.value ? event.target.value.split(",").map((v) => v.trim()) : [])}
    />
  ),
};
