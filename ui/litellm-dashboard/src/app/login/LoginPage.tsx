"use client";

import { useLogin } from "@/app/(dashboard)/hooks/login/useLogin";
import { useUIConfig } from "@/app/(dashboard)/hooks/uiConfig/useUIConfig";
import LoadingScreen from "@/components/common_components/LoadingScreen";
import { exchangeLoginCode, getProxyBaseUrl, switchToWorkerUrl } from "@/components/networking";
import { Label } from "@/components/ui/label";
import { ThemeProvider, useTheme } from "@/contexts/ThemeContext";
import { clearTokenCookies, getCookieFromDocument } from "@/utils/cookieUtils";
import { isJwtExpired } from "@/utils/jwtUtils";
import { consumeReturnUrl, getLoginUrl, getReturnUrl, isValidReturnUrl } from "@/utils/returnUrlUtils";
import { CloudServerOutlined } from "@ant-design/icons";
import { Select } from "antd";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useWorker } from "@/hooks/useWorker";
import { AdminUiDisabled } from "./AdminUiDisabled";
import { type Credentials, CredentialsForm, DefaultCredentialsHint, LoginError, SsoSignIn } from "./LoginForm";
import { LoginCard, LoginLogo, LoginShell } from "./LoginShell";

function LoginPageContent() {
  const [isLoading, setIsLoading] = useState(true);
  const { data: uiConfig, isLoading: isConfigLoading } = useUIConfig();
  const loginMutation = useLogin();
  const router = useRouter();
  const { workers, selectWorker } = useWorker();
  const { logoUrl } = useTheme();
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);

  // Pre-select worker from URL param (e.g. /ui/login?worker=team-b)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const workerParam = params.get("worker");
    if (workerParam) {
      setSelectedWorkerId(workerParam);
    }
  }, []);

  useEffect(() => {
    if (isConfigLoading) {
      return;
    }

    // Check if admin UI is disabled
    if (uiConfig && uiConfig.admin_ui_disabled) {
      setIsLoading(false);
      return;
    }

    // Cross-origin SSO: worker redirected back with a single-use code.
    // Exchange it for the JWT via the worker's /v3/login/exchange endpoint.
    const params = new URLSearchParams(window.location.search);
    const rawSsoCode = params.get("code");
    // Validate the SSO code is a plausible OAuth authorization code (alphanumeric
    // plus common URL-safe chars) so that arbitrary user input cannot trigger the
    // exchange endpoint.
    const ssoCode = rawSsoCode && /^[a-zA-Z0-9._~+/=-]+$/.test(rawSsoCode) ? rawSsoCode : null;
    if (ssoCode) {
      const rawWorkerUrl = localStorage.getItem("litellm_worker_url");
      // Validate the stored worker URL: only allow http(s) URLs.
      const workerUrl = rawWorkerUrl && /^https?:\/\/.+/.test(rawWorkerUrl) ? rawWorkerUrl : null;
      exchangeLoginCode(ssoCode, workerUrl).then(() => {
        params.delete("code");
        const cleanSearch = params.toString();
        window.history.replaceState(null, "", window.location.pathname + (cleanSearch ? `?${cleanSearch}` : ""));
        router.replace("/ui/?login=success");
      });
      return;
    }

    // If switching workers on a control plane, clear the old token and show login
    const switchingWorker = params.has("worker");
    if (switchingWorker && uiConfig?.is_control_plane) {
      clearTokenCookies();
      setIsLoading(false);
      return;
    }

    const rawToken = getCookieFromDocument("token");
    if (rawToken && !isJwtExpired(rawToken)) {
      // User already logged in - redirect to return URL or default
      const returnUrl = consumeReturnUrl();
      if (returnUrl) {
        router.replace(returnUrl);
      } else {
        router.replace("/ui");
      }
      return;
    }

    if (uiConfig && uiConfig.auto_redirect_to_sso) {
      // For SSO, pass the return URL to the SSO endpoint
      const returnUrl = getReturnUrl();
      let ssoUrl = `${getProxyBaseUrl()}/sso/key/generate`;
      if (returnUrl && isValidReturnUrl(returnUrl)) {
        ssoUrl += `?redirect_to=${encodeURIComponent(returnUrl)}`;
      }
      router.push(ssoUrl);
      return;
    }

    setIsLoading(false);
  }, [isConfigLoading, router, uiConfig]);

  const handleSubmit = ({ username, password }: Credentials) => {
    // If a worker is selected, point proxyBaseUrl at it before login
    const selectedWorker = workers.find((w) => w.worker_id === selectedWorkerId);
    if (selectedWorker) {
      switchToWorkerUrl(selectedWorker.url);
    }

    loginMutation.mutate(
      { username, password, useV3: !!selectedWorker },
      {
        onSuccess: (data) => {
          // Update the worker context with the selected worker
          if (selectedWorker) {
            selectWorker(selectedWorker.worker_id);
            // Stay on the CP's UI — proxyBaseUrl already points at the worker
            router.push("/ui/?login=success");
          } else {
            // Normal (non-control-plane) login — follow the server's redirect
            const returnUrl = consumeReturnUrl();
            if (returnUrl) {
              router.push(returnUrl);
            } else {
              router.push(data.redirect_url);
            }
          }
        },
        onError: () => {
          // Reset proxyBaseUrl on login failure
          if (selectedWorker) {
            switchToWorkerUrl(null);
          }
        },
      },
    );
  };

  const error = loginMutation.error instanceof Error ? loginMutation.error.message : null;
  const isLoginLoading = loginMutation.isPending;

  const startSso = () => {
    const selectedWorker = workers.find((w) => w.worker_id === selectedWorkerId);
    if (selectedWorker) {
      // Store worker selection so useWorker hook restores it after redirect
      localStorage.setItem("litellm_selected_worker_id", selectedWorker.worker_id);
      switchToWorkerUrl(selectedWorker.url);
    }
    // SSO on the worker (or this instance if no worker), always
    // include return_to so the callback redirects back here
    const ssoBase = selectedWorker?.url ?? getProxyBaseUrl();
    const returnTo = encodeURIComponent(getLoginUrl(window.location.origin));
    router.push(`${ssoBase}/sso/key/generate?return_to=${returnTo}`);
  };

  if (isConfigLoading || isLoading) {
    return <LoadingScreen />;
  }

  const logoSrc = logoUrl || `${getProxyBaseUrl()}/get_image`;

  if (uiConfig && uiConfig.admin_ui_disabled) {
    return <AdminUiDisabled logoSrc={logoSrc} />;
  }

  const showWorkers = Boolean(uiConfig?.is_control_plane) && workers.length > 0;

  return (
    <LoginShell>
      <LoginCard>
        <LoginLogo src={logoSrc} />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">Access your LiteLLM admin console</p>
        <div className="mt-6 space-y-5">
          {!uiConfig?.hide_default_credentials_hint && <DefaultCredentialsHint />}
          {error && <LoginError message={error} />}
          {showWorkers && (
            <div className="space-y-1.5">
              <Label htmlFor="login-worker">Worker</Label>
              <Select
                id="login-worker"
                className="w-full"
                value={selectedWorkerId || undefined}
                onChange={(value) => setSelectedWorkerId(value)}
                placeholder="Choose a worker to connect to"
                size="large"
                suffixIcon={<CloudServerOutlined />}
                options={workers.map((w) => ({ label: w.name, value: w.worker_id }))}
              />
            </div>
          )}
          <CredentialsForm isSubmitting={isLoginLoading} onSubmit={handleSubmit} />
          <SsoSignIn
            configured={Boolean(uiConfig?.sso_configured)}
            disabled={isLoginLoading || (!!selectedWorkerId && workers.length === 0)}
            onStart={startSso}
          />
          {uiConfig?.sso_configured && (
            <p className="text-xs text-muted-foreground">
              Single sign-on is enabled, but this page no longer redirects to it on its own. Set{" "}
              <code className="font-mono text-foreground">AUTO_REDIRECT_UI_LOGIN_TO_SSO=true</code> to turn the redirect
              back on
            </p>
          )}
        </div>
      </LoginCard>
    </LoginShell>
  );
}

export default function LoginPage() {
  return (
    <ThemeProvider>
      <LoginPageContent />
    </ThemeProvider>
  );
}
