"use client";

import type { Team } from "@/components/key_team_helpers/key_list";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ModelView, TeamScope } from "./modelQuery";

const PERSONAL = "personal";

const VIEW_ITEMS: readonly { readonly value: ModelView; readonly label: string }[] = [
  { value: "all", label: "All available models" },
  { value: "current_team", label: "Current team models" },
];

interface ModelScopeBarProps {
  readonly teams: readonly Team[];
  readonly scope: TeamScope;
  readonly onScopeChange: (scope: TeamScope) => void;
  readonly view: ModelView;
  readonly onViewChange: (view: ModelView) => void;
}

const isModelView = (value: unknown): value is ModelView => value === "all" || value === "current_team";

const keysPageHint = (scope: TeamScope, teams: readonly Team[]): string => {
  if (scope.kind === "personal") return "A virtual key created without a team can use these models.";
  const team = teams.find((candidate) => candidate.team_id === scope.teamId);
  return `A virtual key created for team "${team?.team_alias || scope.teamId}" can use these models.`;
};

export function ModelScopeBar({ teams, scope, onScopeChange, view, onViewChange }: ModelScopeBarProps) {
  const teamItems = [
    { value: PERSONAL, label: "Personal" },
    ...teams
      .filter((team) => team.team_id)
      .map((team) => ({ value: team.team_id, label: team.team_alias || team.team_id })),
  ];
  const scopeValue = scope.kind === "personal" ? PERSONAL : scope.teamId;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <label className="eyebrow" htmlFor="model-scope-team">
          Team
        </label>
        <Select
          items={teamItems}
          value={scopeValue}
          onValueChange={(next) =>
            onScopeChange(
              typeof next === "string" && next !== PERSONAL ? { kind: "team", teamId: next } : { kind: "personal" },
            )
          }
        >
          <SelectTrigger id="model-scope-team" size="sm" className="w-56" data-testid="model-scope-team">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {teamItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="eyebrow" htmlFor="model-scope-view">
          View
        </label>
        <Select items={VIEW_ITEMS} value={view} onValueChange={(next) => isModelView(next) && onViewChange(next)}>
          <SelectTrigger id="model-scope-view" size="sm" className="w-56" data-testid="model-scope-view">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {VIEW_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {view === "current_team" ? <p className="text-xs text-muted-foreground">{keysPageHint(scope, teams)}</p> : null}
    </div>
  );
}
