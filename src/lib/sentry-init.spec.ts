import { readFileSync } from "fs";
import { join } from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({
  captureRequestError: vi.fn(),
  init: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("DSN is read from environment config; no DSN is hardcoded in source", () => {
  it("calls Sentry.init with the DSN value passed to initSentry", async () => {
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");
    const mockDsn = "https://abc123@o123456.ingest.sentry.io/789";

    initSentry(mockDsn);

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ dsn: mockDsn }),
    );
  });

  it("passes a different DSN when called with a different value", async () => {
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");
    const altDsn = "https://xyz999@o654321.ingest.sentry.io/321";

    initSentry(altDsn);

    expect(init).toHaveBeenCalledWith(expect.objectContaining({ dsn: altDsn }));
  });
});

describe("Sentry is initialised only when NEXT_PUBLIC_SENTRY_DSN is present (no crashes in environments where it is absent)", () => {
  it("does not call Sentry.init when DSN is undefined", async () => {
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry(undefined);

    expect(init).not.toHaveBeenCalled();
  });

  it("does not call Sentry.init when DSN is an empty string", async () => {
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry("");

    expect(init).not.toHaveBeenCalled();
  });

  it("does not throw when DSN is undefined", async () => {
    const { initSentry } = await import("@/lib/sentry-init");

    expect(() => {
      initSentry(undefined);
    }).not.toThrow();
  });
});

describe("Unhandled exceptions in client components are captured (init config enables error capture)", () => {
  it("disables performance tracing (tracesSampleRate: 0)", async () => {
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry("https://abc123@o123456.ingest.sentry.io/789");

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ tracesSampleRate: 0 }),
    );
  });
});

describe("Unhandled exceptions in server components / route handlers are captured (instrumentation registers Sentry)", () => {
  it("calls initSentry with process.env.NEXT_PUBLIC_SENTRY_DSN when register() is called in nodejs runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv(
      "NEXT_PUBLIC_SENTRY_DSN",
      "https://env123@o999.ingest.sentry.io/111",
    );

    const { init } = await import("@sentry/nextjs");

    // The instrumentation module reads the DSN from env and passes it to initSentry
    const { register } = await import("@/instrumentation");

    await register();

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: "https://env123@o999.ingest.sentry.io/111",
      }),
    );
  });

  it("calls initSentry with process.env.NEXT_PUBLIC_SENTRY_DSN when register() is called in edge runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    vi.stubEnv(
      "NEXT_PUBLIC_SENTRY_DSN",
      "https://edge456@o888.ingest.sentry.io/222",
    );

    const { init } = await import("@sentry/nextjs");

    const { register } = await import("@/instrumentation");

    await register();

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: "https://edge456@o888.ingest.sentry.io/222",
      }),
    );
  });
});

// ─── Criterion 1: Sentry environment tag set from NEXT_PUBLIC_APP_ENV ─────────

describe("Sentry errors from staging are distinguishable from production errors via environment tag", () => {
  it("initSentry passes NEXT_PUBLIC_APP_ENV as environment to Sentry.init", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry("https://abc@o1.ingest.sentry.io/1");

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ environment: "production" }),
    );
  });

  it("initSentry reports 'development' from a dev server whatever NEXT_PUBLIC_APP_ENV says", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "preview");
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry("https://abc@o1.ingest.sentry.io/1");

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ environment: "development" }),
    );
  });

  it("initSentry falls back to 'development' when NEXT_PUBLIC_APP_ENV is absent", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "");
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry("https://abc@o1.ingest.sentry.io/1");

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ environment: "development" }),
    );
  });
});

// ─── Local dev servers don't report to Sentry ─────────────────────────────────

describe("Sentry reports from deployments but not from a local dev server", () => {
  const DSN = "https://abc@o1.ingest.sentry.io/1";

  // A developer testing Sentry may have the opt-in exported in their shell.
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DEV_ENABLED", "");
  });

  it.each(["production", "staging", "preview"])(
    "is enabled in a %s deployment",
    async (appEnv) => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("NEXT_PUBLIC_APP_ENV", appEnv);
      const { initSentry } = await import("@/lib/sentry-init");
      const { init } = await import("@sentry/nextjs");

      initSentry(DSN);

      expect(init).toHaveBeenCalledWith(
        expect.objectContaining({ enabled: true }),
      );
    },
  );

  it("is disabled on a dev server whatever NEXT_PUBLIC_APP_ENV says", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry(DSN);

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: false }),
    );
  });

  it("stays enabled in a build with no NEXT_PUBLIC_APP_ENV", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "");
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry(DSN);

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: true }),
    );
  });

  it("is enabled on a dev server that opts in with NEXT_PUBLIC_SENTRY_DEV_ENABLED=true", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DEV_ENABLED", "true");
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry(DSN);

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: true }),
    );
  });

  it("stays disabled on a dev server when NEXT_PUBLIC_SENTRY_DEV_ENABLED is not exactly 'true'", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DEV_ENABLED", "1");
    const { initSentry } = await import("@/lib/sentry-init");
    const { init } = await import("@sentry/nextjs");

    initSentry(DSN);

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: false }),
    );
  });
});

// ─── Criterion 2: environment tag documented in deployment config ─────────────

describe("The approach is documented in the deployment config", () => {
  it("deployment/production.yml sets NEXT_PUBLIC_APP_ENV to 'production'", () => {
    const path = join(import.meta.dirname, "../../deployment/production.yml");
    const raw = readFileSync(path, "utf-8");
    expect(raw).toMatch(/NEXT_PUBLIC_APP_ENV:\s*["']?production["']?/);
  });

  it("deployment/staging.yml sets NEXT_PUBLIC_APP_ENV to 'preview'", () => {
    const path = join(import.meta.dirname, "../../deployment/staging.yml");
    const raw = readFileSync(path, "utf-8");
    expect(raw).toMatch(/NEXT_PUBLIC_APP_ENV:\s*["']?preview["']?/);
  });
});
