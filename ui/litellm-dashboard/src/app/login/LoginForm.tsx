import { Eye, EyeOff, Info, KeyRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";

export interface Credentials {
  username: string;
  password: string;
}

interface CredentialsFormProps {
  isSubmitting: boolean;
  onSubmit: (credentials: Credentials) => void;
}

const DOCS_URL = "https://docs.litellm.ai/docs/proxy/ui";

function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-err">
      {message}
    </p>
  );
}

export function CredentialsForm({ isSubmitting, onSubmit }: CredentialsFormProps) {
  const [credentials, setCredentials] = useState<Credentials>({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const usernameError = attempted && !credentials.username ? "Please enter your username" : null;
  const passwordError = attempted && !credentials.password ? "Please enter your password" : null;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAttempted(true);
    if (!credentials.username || !credentials.password) return;
    onSubmit(credentials);
  };

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="login-username">Username</Label>
        <Input
          id="login-username"
          autoComplete="username"
          placeholder="Enter your username"
          className="h-10"
          value={credentials.username}
          onChange={(event) => setCredentials({ ...credentials, username: event.target.value })}
          disabled={isSubmitting}
          aria-invalid={usernameError !== null}
          aria-describedby={usernameError ? "login-username-error" : undefined}
        />
        <FieldError id="login-username-error" message={usernameError} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="login-password">Password</Label>
        <InputGroup className="h-10">
          <InputGroupInput
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Your password or master key"
            value={credentials.password}
            onChange={(event) => setCredentials({ ...credentials, password: event.target.value })}
            disabled={isSubmitting}
            aria-invalid={passwordError !== null}
            aria-describedby={passwordError ? "login-password-error" : undefined}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <FieldError id="login-password-error" message={passwordError} />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}

interface SsoSignInProps {
  configured: boolean;
  disabled: boolean;
  onStart: () => void;
}

export function SsoSignIn({ configured, disabled, onStart }: SsoSignInProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        <span className="eyebrow">or</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        disabled={!configured || disabled}
        onClick={onStart}
        aria-describedby={configured ? undefined : "login-sso-hint"}
      >
        <KeyRound />
        Sign in with SSO
      </Button>
      {!configured && (
        <p id="login-sso-hint" className="text-center text-xs text-muted-foreground">
          Single sign-on is not configured on this proxy
        </p>
      )}
    </div>
  );
}

export function DefaultCredentialsHint() {
  return (
    <div className="flex gap-3 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
      <Info className="mt-px size-4 flex-none text-primary" aria-hidden />
      <div className="space-y-1">
        <p>
          The default username is <code className="font-mono text-foreground">admin</code> and the password is your
          proxy&apos;s <code className="font-mono text-foreground">MASTER_KEY</code>
        </p>
        <p>
          Setting up UI credentials or SSO?{" "}
          <a href={DOCS_URL} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
            Read the docs
          </a>
        </p>
      </div>
    </div>
  );
}

export function LoginError({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">
      {message}
    </div>
  );
}
