import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({
  captureRouterTransitionStart: vi.fn(),
  init: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

// `scripts/check-client-sentry.mjs` checks the other half: that the build puts
// this file in the browser bundle.
describe("instrumentation-client", () => {
  it("initialises Sentry with NEXT_PUBLIC_SENTRY_DSN when it loads", async () => {
    const dsn = "https://client789@o777.ingest.sentry.io/333";
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", dsn);
    const { init } = await import("@sentry/nextjs");

    await import("@/instrumentation-client");

    expect(init).toHaveBeenCalledWith(expect.objectContaining({ dsn }));
  });

  it("reports client-side navigations to Sentry", async () => {
    const { captureRouterTransitionStart } = await import("@sentry/nextjs");

    const { onRouterTransitionStart } =
      await import("@/instrumentation-client");

    expect(onRouterTransitionStart).toBe(captureRouterTransitionStart);
  });
});
