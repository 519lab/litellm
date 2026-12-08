import type { FormInstance } from "antd";
import { Form, Input } from "antd";
import React from "react";
import AgentSelector from "../../agent_management/AgentSelector";
import MCPServerSelector from "../../mcp_server_management/MCPServerSelector";
import MCPToolPermissions from "../../mcp_server_management/MCPToolPermissions";
import { NO_MCP_SERVERS_SENTINEL } from "../../mcp_tools/constants";
import { FieldLabel, SettingsCollapsible, SubsectionTitle } from "./formLayout";

interface ToolAccessSettingsProps {
  readonly form: FormInstance;
  readonly accessToken: string;
  readonly selectedTeamId: string | null;
}

interface FormValuesSnapshot {
  readonly allowed_mcp_servers_and_groups?: unknown;
  readonly mcp_tool_permissions?: unknown;
}

const mcpSelectionChanged = (prev: FormValuesSnapshot, current: FormValuesSnapshot): boolean =>
  prev.allowed_mcp_servers_and_groups !== current.allowed_mcp_servers_and_groups ||
  prev.mcp_tool_permissions !== current.mcp_tool_permissions;

const ToolAccessSettings = ({ form, accessToken, selectedTeamId }: ToolAccessSettingsProps) => (
  <>
    <SettingsCollapsible title={<SubsectionTitle>MCP Settings</SubsectionTitle>}>
      <Form.Item
        label={
          <FieldLabel
            label="Allowed MCP Servers"
            tooltip="Select which MCP servers or access groups this key can access"
          />
        }
        name="allowed_mcp_servers_and_groups"
        help="Select MCP servers or access groups this key can access"
      >
        <MCPServerSelector
          onChange={(val) => form.setFieldValue("allowed_mcp_servers_and_groups", val)}
          value={form.getFieldValue("allowed_mcp_servers_and_groups")}
          accessToken={accessToken}
          teamId={selectedTeamId}
          placeholder="Select MCP servers or access groups (optional)"
          allowNoMcpServers
        />
      </Form.Item>

      <Form.Item name="mcp_tool_permissions" initialValue={{}} hidden>
        <Input type="hidden" />
      </Form.Item>

      <Form.Item noStyle shouldUpdate={mcpSelectionChanged}>
        {() => (
          <div className="mt-6">
            <MCPToolPermissions
              accessToken={accessToken}
              selectedServers={(form.getFieldValue("allowed_mcp_servers_and_groups")?.servers || []).filter(
                (s: string) => s !== NO_MCP_SERVERS_SENTINEL,
              )}
              toolPermissions={form.getFieldValue("mcp_tool_permissions") || {}}
              onChange={(toolPerms) => form.setFieldsValue({ mcp_tool_permissions: toolPerms })}
            />
          </div>
        )}
      </Form.Item>
    </SettingsCollapsible>

    <SettingsCollapsible title={<SubsectionTitle>Agent Settings</SubsectionTitle>}>
      <Form.Item
        label={<FieldLabel label="Allowed Agents" tooltip="Select which agents or access groups this key can access" />}
        name="allowed_agents_and_groups"
        help="Select agents or access groups this key can access"
      >
        <AgentSelector
          onChange={(val) => form.setFieldValue("allowed_agents_and_groups", val)}
          value={form.getFieldValue("allowed_agents_and_groups")}
          accessToken={accessToken}
          placeholder="Select agents or access groups (optional)"
        />
      </Form.Item>
    </SettingsCollapsible>
  </>
);

export default ToolAccessSettings;
