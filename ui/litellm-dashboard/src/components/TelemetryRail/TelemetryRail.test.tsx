import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { fetchMock, routes, statuses } = vi.hoisted(() => {
  const routes = new Map<string, unknown>();
  const statuses = new Map<string, number>();
  const fetchMock = vi.fn(async (input: Request) => {
    const path = new URL(input.url).pathname;
    if (!routes.has(path)) return new Response(JSON.stringify({ error: "no route" }), { status: 404 });
    return new Response(JSON.stringify(routes.get(path)), {
      status: statuses.get(path) ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return { fetchMock, routes, statuses };
});

import { TelemetryRail } from "./TelemetryRail";

const NOW = Date.parse("2026-12-06T12:00:00Z");

const live = {
  available: true,
  window_seconds: 60,
  bucket_seconds: 5,
  lag_seconds: 15,
  requests: 24,
  failures: 3,
  requests_per_second: 0.4,
  error_rate: 0.125,
  buckets: [
    { start: "2026-12-06T11:58:45Z", requests: 4, failures: 0 },
    { start: "2026-12-06T11:58:50Z", requests: 20, failures: 3 },
  ],
};

const health = {
  latest_health_checks: {
    "id-1": { model_name: "gpt-fast", status: "healthy", checked_at: new Date(NOW - 4 * 60_000).toISOString() },
    "id-2": { model_name: "claude-main", status: "unhealthy", checked_at: new Date(NOW - 60_000).toISOString() },
    "id-3": { model_name: "old-model", status: "healthy", checked_at: new Date(NOW - 5 * 3_600_000).toISOString() },
  },
  total_models: 3,
};

const setRoutes = (overrides: Record<string, unknown> = {}) => {
  routes.clear();
  statuses.clear();
  routes.set("/global/activity/live", live);
  routes.set("/user/daily/activity/aggregated", { results: [], metadata: { total_spend: 123.45 } });
  routes.set("/global/spend", { spend: 400, max_budget: 500 });
  routes.set("/health/latest", health);
  Object.entries(overrides).forEach(([path, body]) => routes.set(path, body));
};

const renderRail = (enabled = true) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<TelemetryRail enabled={enabled} />, { wrapper });
};

const requestedPaths = (): string[] => fetchMock.mock.calls.map(([req]) => new URL(req.url).pathname);

const cell = (name: string) => screen.getByRole("region", { name });

describe("TelemetryRail", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    fetchMock.mockClear();
    setRoutes();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the live rate, error rate and reporting delay from the live activity endpoint", async () => {
    renderRail();
    const traffic = await waitFor(() => {
      const region = cell("Live traffic");
      expect(within(region).getByText("0.40")).toBeInTheDocument();
      return region;
    });
    expect(within(traffic).getByText("12.5% err")).toHaveClass("text-err");
    expect(within(traffic).getByText(/last 60s · ~15s delay/)).toBeInTheDocument();
    expect(within(traffic).getByRole("img", { name: /requests per bucket/i })).toBeInTheDocument();
  });

  it("says spend logs are disabled instead of showing a zero rate", async () => {
    setRoutes({ "/global/activity/live": { ...live, available: false, requests: 0, requests_per_second: 0 } });
    renderRail();
    expect(await within(cell("Live traffic")).findByText("Spend logs are disabled")).toBeInTheDocument();
    expect(within(cell("Live traffic")).queryByText(/req\/s/)).not.toBeInTheDocument();
  });

  it("shows month-to-date spend against the proxy budget with a meter", async () => {
    renderRail();
    const spend = cell("Spend this month");
    expect(await within(spend).findByText("$123.45")).toBeInTheDocument();
    expect(await within(spend).findByText("of $500.00 budget")).toBeInTheDocument();
    expect(within(spend).getByRole("meter", { name: "Spend against the proxy budget" })).toBeInTheDocument();
  });

  it("hides the budget meter when the proxy has no budget", async () => {
    setRoutes({ "/global/spend": { spend: 400, max_budget: null } });
    renderRail();
    const spend = cell("Spend this month");
    expect(await within(spend).findByText("$123.45")).toBeInTheDocument();
    await waitFor(() => expect(requestedPaths()).toContain("/global/spend"));
    expect(within(spend).queryByRole("meter")).not.toBeInTheDocument();
    expect(within(spend).queryByText(/budget/)).not.toBeInTheDocument();
  });

  it("counts healthy, failing and stale models and names the failing ones", async () => {
    renderRail();
    const region = cell("Model health");
    expect(await within(region).findByText(/2 healthy/)).toBeInTheDocument();
    expect(within(region).getByText(/1 failing/)).toBeInTheDocument();
    expect(within(region).getByText(/1 stale/)).toBeInTheDocument();
    expect(within(region).getByText("claude-main")).toBeInTheDocument();
  });

  it("reads stored health results only and never triggers a live /health check", async () => {
    renderRail();
    await within(cell("Model health")).findByText(/healthy/);
    expect(requestedPaths()).toContain("/health/latest");
    expect(requestedPaths()).not.toContain("/health");
  });

  it("asks for the month to date in the caller's timezone", async () => {
    renderRail();
    await within(cell("Spend this month")).findByText("$123.45");
    const call = fetchMock.mock.calls.find(([req]) => req.url.includes("/user/daily/activity/aggregated"));
    const query = new URL(call![0].url).searchParams;
    expect(query.get("start_date")).toBe("2026-12-01");
    expect(query.get("end_date")).toBe("2026-12-06");
    expect(query.get("user_id")).toBeNull();
  });

  it("renders nothing and makes no requests when disabled", () => {
    const { container } = renderRail(false);
    expect(container).toBeEmptyDOMElement();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("TelemetryRail live polling", () => {
  const liveRequests = (): number => requestedPaths().filter((p) => p === "/global/activity/live").length;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    vi.setSystemTime(NOW);
    fetchMock.mockClear();
    setRoutes();
    focusManager.setFocused(true);
  });

  afterEach(() => {
    focusManager.setFocused(undefined);
    vi.useRealTimers();
  });

  it("polls every 5 seconds while the tab is visible", async () => {
    renderRail();
    await vi.advanceTimersByTimeAsync(100);
    expect(liveRequests()).toBe(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(liveRequests()).toBe(3);
  });

  it("pauses while the tab is hidden and resumes when it is shown again", async () => {
    renderRail();
    await vi.advanceTimersByTimeAsync(100);
    focusManager.setFocused(false);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(liveRequests()).toBe(1);
    focusManager.setFocused(true);
    await vi.advanceTimersByTimeAsync(5_100);
    expect(liveRequests()).toBeGreaterThan(1);
  });

  it("stops polling once the session is rejected, so a dead tab cannot inflate the error rate", async () => {
    statuses.set("/global/activity/live", 401);
    renderRail();
    await vi.advanceTimersByTimeAsync(100);
    expect(liveRequests()).toBe(1);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(liveRequests()).toBe(1);
  });
});
