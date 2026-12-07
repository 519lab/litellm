import { InfoCircleOutlined } from "@ant-design/icons";
import { Tooltip } from "antd";
import { ChevronDown } from "lucide-react";
import React from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

const INFO_ICON_STYLE = { marginLeft: "4px" };

interface FieldLabelProps {
  readonly label: React.ReactNode;
  readonly tooltip: React.ReactNode;
  readonly docsHref?: string;
}

export const FieldLabel = ({ label, tooltip, docsHref }: FieldLabelProps) => (
  <span>
    {label}{" "}
    <Tooltip title={tooltip}>
      {docsHref ? (
        <a href={docsHref} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
          <InfoCircleOutlined style={INFO_ICON_STYLE} />
        </a>
      ) : (
        <InfoCircleOutlined style={INFO_ICON_STYLE} />
      )}
    </Tooltip>
  </span>
);

export const SectionTitle = ({ children }: { readonly children: React.ReactNode }) => (
  <h2 className="mb-4 font-display text-lg font-semibold tracking-tight text-foreground">{children}</h2>
);

interface SettingsCollapsibleProps {
  readonly title: React.ReactNode;
  readonly children: React.ReactNode;
  readonly persistentContent?: React.ReactNode;
}

export const SettingsCollapsible = ({ title, children, persistentContent }: SettingsCollapsibleProps) => (
  <Collapsible className="mt-4 mb-4 rounded-md border border-border bg-card">
    <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 rounded-md px-4 py-3 text-left text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      {title}
      <ChevronDown
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-180"
      />
    </CollapsibleTrigger>
    <CollapsibleContent className="px-4 pb-3">{children}</CollapsibleContent>
    {persistentContent}
  </Collapsible>
);

export const SubsectionTitle = ({ children }: { readonly children: React.ReactNode }) => (
  <span className="font-semibold">{children}</span>
);
