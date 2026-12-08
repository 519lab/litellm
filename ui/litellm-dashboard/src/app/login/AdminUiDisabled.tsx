import { TriangleAlert } from "lucide-react";
import { LoginCard, LoginLogo, LoginShell } from "./LoginShell";

export function AdminUiDisabled({ logoSrc }: { logoSrc: string }) {
  return (
    <LoginShell>
      <LoginCard>
        <LoginLogo src={logoSrc} />
        <div role="alert" className="mt-6 space-y-3">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <TriangleAlert className="size-5 text-warn" aria-hidden />
            Admin UI Disabled
          </h1>
          <p className="text-sm text-muted-foreground">
            The administrator has turned off the admin UI on this proxy. To turn it back on, set this environment
            variable and restart the proxy
          </p>
          <code className="block rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-xs">
            DISABLE_ADMIN_UI=False
          </code>
        </div>
      </LoginCard>
    </LoginShell>
  );
}
