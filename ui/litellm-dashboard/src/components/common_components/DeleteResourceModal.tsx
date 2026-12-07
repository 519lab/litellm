import { Input, Modal } from "antd";
import { TriangleAlert } from "lucide-react";
import React, { useEffect, useState } from "react";

import { cn } from "@/lib/cva.config";

interface ResourceInformationItem {
  label: string;
  value: string | number | undefined | null;
  code?: boolean;
  className?: string;
}

interface DeleteResourceModalProps {
  isOpen: boolean;
  title: string;
  alertMessage?: string;
  message: string;
  resourceInformationTitle?: string;
  resourceInformation?: ResourceInformationItem[];
  onCancel: () => void;
  onOk: () => void;
  confirmLoading: boolean;
  requiredConfirmation?: string;
}

function ResourcePanel({ title, items }: { title?: string; items: readonly ResourceInformationItem[] }) {
  return (
    <section className="rounded-lg border border-err/30 bg-err/5">
      {title && <h4 className="border-b border-err/20 px-4 py-2 text-sm font-semibold text-foreground">{title}</h4>}
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 px-4 py-3 text-sm">
        {items.map(({ label, value, code, className }) => (
          <React.Fragment key={label}>
            <dt className="font-medium text-muted-foreground">{label}</dt>
            <dd className={cn("min-w-0 break-all text-foreground", code && "font-mono text-xs", className)}>
              {value ?? "-"}
            </dd>
          </React.Fragment>
        ))}
      </dl>
    </section>
  );
}

export default function DeleteResourceModal({
  isOpen,
  title,
  alertMessage,
  message,
  resourceInformationTitle,
  resourceInformation,
  onCancel,
  onOk,
  confirmLoading,
  requiredConfirmation,
}: DeleteResourceModalProps) {
  const [requiredConfirmationInput, setRequiredConfirmationInput] = useState("");

  useEffect(() => {
    if (isOpen) {
      setRequiredConfirmationInput("");
    }
  }, [isOpen]);

  return (
    <Modal
      title={<span className="font-display">{title}</span>}
      open={isOpen}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={confirmLoading}
      okText={confirmLoading ? "Deleting..." : "Delete"}
      cancelText="Cancel"
      okButtonProps={{
        danger: true,
        disabled: (!!requiredConfirmation && requiredConfirmationInput !== requiredConfirmation) || confirmLoading,
      }}
      cancelButtonProps={{ disabled: confirmLoading }}
    >
      <div className="space-y-4">
        {alertMessage && (
          <p className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-warn">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{alertMessage}</span>
          </p>
        )}
        {(resourceInformationTitle || resourceInformation) && (
          <ResourcePanel title={resourceInformationTitle} items={resourceInformation ?? []} />
        )}
        <p className="text-sm text-foreground">{message}</p>
        {requiredConfirmation && (
          <div className="border-t border-border pt-4">
            <label htmlFor="delete-resource-confirmation" className="mb-2 block text-sm text-muted-foreground">
              Type <span className="font-mono font-semibold text-err">{requiredConfirmation}</span> to confirm deletion:
            </label>
            <Input
              id="delete-resource-confirmation"
              value={requiredConfirmationInput}
              onChange={(e) => setRequiredConfirmationInput(e.target.value)}
              placeholder={requiredConfirmation}
              className="font-mono"
              status={requiredConfirmationInput && requiredConfirmationInput !== requiredConfirmation ? "error" : ""}
              autoFocus
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
