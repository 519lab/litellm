import { Alert, Typography } from "antd";
import { useState } from "react";
import { useAgents } from "@/app/(dashboard)/hooks/agents/useAgents";
import { useCustomers } from "@/app/(dashboard)/hooks/customers/useCustomers";
import type { Team } from "@/components/key_team_helpers/key_list";
import type { Organization } from "@/components/networking";
import UserAgentActivity from "@/components/user_agent_activity";
import EntityUsage, { type EntityList } from "./EntityUsage/EntityUsage";
import type { DateRange } from "./UsageToolbar/UsageToolbar";
import type { UsageOption } from "./UsageViewSelect/UsageViewSelect";

type EntityView = Exclude<UsageOption, "global" | "my-usage" | "user-agent-activity">;

interface EntityUsagePanelsProps {
  view: UsageOption;
  accessToken: string | null;
  userRole: string | null;
  dateValue: DateRange;
  teams: Team[];
  organizations: Organization[];
  tags: EntityList[];
  userOptions: EntityList[];
}

const orNull = (list: EntityList[] | undefined): EntityList[] | null => (list && list.length > 0 ? list : null);

function CredentialTagBanner() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <Alert
      banner
      type="info"
      message="Reusable credentials are automatically tracked as tags"
      description={
        <Typography.Text>
          When a reusable credential is used, it will appear as a tag prefixed with{" "}
          <Typography.Text code>Credential: </Typography.Text>
          in this view.
        </Typography.Text>
      }
      closable
      onClose={() => setOpen(false)}
      className="mb-5"
    />
  );
}

export function EntityUsagePanels(props: EntityUsagePanelsProps) {
  const { view, accessToken, userRole, dateValue } = props;
  const { data: customers = [] } = useCustomers();
  const { data: agentsResponse } = useAgents();

  if (view === "user-agent-activity") {
    return <UserAgentActivity accessToken={accessToken} userRole={userRole} dateValue={dateValue} />;
  }
  if (view === "global" || view === "my-usage") return null;

  const entityLists: Record<EntityView, EntityList[] | null> = {
    organization:
      props.organizations?.map((org) => ({ label: org.organization_alias, value: org.organization_id })) ?? null,
    team: props.teams?.map((team) => ({ label: team.team_alias, value: team.team_id })) ?? null,
    customer: customers.map((customer) => ({ label: customer.alias || customer.user_id, value: customer.user_id })),
    tag: props.tags,
    agent: agentsResponse?.agents?.map((agent) => ({ label: agent.agent_name, value: agent.agent_id })) ?? null,
    user: orNull(props.userOptions),
  };

  return (
    <>
      {view === "tag" && <CredentialTagBanner />}
      <EntityUsage
        key={view}
        accessToken={accessToken}
        entityType={view}
        entityList={entityLists[view]}
        dateValue={dateValue}
      />
    </>
  );
}
