import type { ReactNode } from "react";

const CAPABILITIES = [
  { tag: "Route", text: "Every model provider behind one OpenAI-compatible endpoint" },
  { tag: "Track", text: "Spend, budgets and rate limits per key, team and user" },
  { tag: "Guard", text: "Guardrails, single sign-on and audit logs on every request" },
] as const;

export function LoginShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-5xl items-center gap-14 lg:grid-cols-[1.1fr_1fr]">
        <section aria-label="About LiteLLM" className="hidden lg:block">
          <p className="eyebrow text-muted-foreground">AI Gateway Console</p>
          <p className="mt-4 font-display text-5xl leading-[1.05] font-semibold tracking-tight">
            Every model. <span className="text-grad">One control plane.</span>
          </p>
          <p className="mt-5 max-w-md text-base text-muted-foreground">
            Manage keys, models, spend and guardrails for every team that calls your LLM gateway
          </p>
          <ul className="mt-10 space-y-4 border-l border-border pl-5">
            {CAPABILITIES.map(({ tag, text }) => (
              <li key={tag} className="flex items-baseline gap-4">
                <span className="eyebrow w-14 flex-none text-grad">{tag}</span>
                <span className="text-sm text-foreground/80">{text}</span>
              </li>
            ))}
          </ul>
        </section>
        <div className="mx-auto w-full max-w-md">{children}</div>
      </div>
    </main>
  );
}

export function LoginLogo({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- the proxy serves this logo at runtime, which a static export cannot optimize
  return <img src={src} alt="LiteLLM" className="h-8 w-auto max-w-[160px] object-contain" />;
}

export function LoginCard({ children }: { children: ReactNode }) {
  return <div className="glass border-grad glow rounded-xl p-8">{children}</div>;
}
