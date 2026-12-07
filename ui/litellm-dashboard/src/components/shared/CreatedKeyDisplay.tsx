import React, { useState } from "react";
import { CopyToClipboard } from "react-copy-to-clipboard";
import { Button } from "antd";
import MessageManager from "@/components/molecules/message_manager";

interface CreatedKeyDisplayProps {
  apiKey: string;
}

/**
 * Shared component for displaying a newly-created virtual key.
 * Used on the Virtual Keys page and in the Add Agent wizard.
 */
const CreatedKeyDisplay: React.FC<CreatedKeyDisplayProps> = ({ apiKey }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    setCopied(true);
    MessageManager.success("Key copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <p className="mb-2">
        Please save this secret key somewhere safe and accessible. For security reasons,{" "}
        <b>you will not be able to view it again</b> through your LiteLLM account. If you lose this secret key, you will
        need to generate a new one.
      </p>

      <p className="mb-1 mt-3 text-sm text-muted-foreground">Virtual Key:</p>
      <pre className="mb-2.5 whitespace-normal break-all rounded-md border border-border bg-muted p-2.5 font-mono text-sm text-foreground">
        {apiKey}
      </pre>

      <CopyToClipboard text={apiKey} onCopy={handleCopy}>
        <Button type="primary" style={{ marginTop: 12 }}>
          {copied ? "Copied!" : "Copy Virtual Key"}
        </Button>
      </CopyToClipboard>
    </div>
  );
};

export default CreatedKeyDisplay;
