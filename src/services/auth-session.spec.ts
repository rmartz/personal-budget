// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  noteSignedOut,
  renewServerSessionIfDue,
  restoreClientSession,
} from "@/services/auth-session";

vi.mock("firebase/auth", () => ({
  signInWithCustomToken: vi.fn(),
}));

vi.mock("@/lib/firebase/client", () => ({
  getClientAuth: vi.fn(() => ({ type: "mock-auth" })),
}));

import { signInWithCustomToken } from "firebase/auth";

const NOW = 1_800_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;

function makeUser(token: string) {
  return { getIdToken: vi.fn().mockResolvedValue(token) } as never;
}

function stubFetch(response: Response): void {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  window.localStorage.clear();
  vi.mocked(signInWithCustomToken).mockResolvedValue({
    user: makeUser("restored-tok"),
  } as never);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("renewServerSessionIfDue", () => {
  it("sends a fresh ID token when the session was never renewed here", async () => {
    stubFetch(new Response(null, { status: 200 }));
    await renewServerSessionIfDue(makeUser("tok-9"));
    expect(fetch).toHaveBeenCalledWith("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "tok-9" }),
    });
  });

  it("skips renewing within a day of the last renewal", async () => {
    window.localStorage.setItem(
      "sessionRenewedAt",
      String(NOW - DAY_MS + 60_000),
    );
    stubFetch(new Response(null, { status: 200 }));
    await renewServerSessionIfDue(makeUser("tok-9"));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("renews once a day has passed", async () => {
    window.localStorage.setItem("sessionRenewedAt", String(NOW - DAY_MS));
    stubFetch(new Response(null, { status: 200 }));
    await renewServerSessionIfDue(makeUser("tok-9"));
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("records when it renewed", async () => {
    stubFetch(new Response(null, { status: 200 }));
    await renewServerSessionIfDue(makeUser("tok-9"));
    expect(window.localStorage.getItem("sessionRenewedAt")).toBe(String(NOW));
  });

  it("records nothing when the server refuses the token", async () => {
    stubFetch(new Response(null, { status: 401 }));
    await renewServerSessionIfDue(makeUser("tok-9"));
    expect(window.localStorage.getItem("sessionRenewedAt")).toBeNull();
  });

  it("lets a restore follow the next sign-in after a sign-out", async () => {
    noteSignedOut();
    stubFetch(new Response(null, { status: 200 }));
    await renewServerSessionIfDue(makeUser("tok-9"));
    vi.mocked(fetch).mockResolvedValue(Response.json({ token: "custom-7" }));
    expect(await restoreClientSession()).toBe(true);
  });

  it("swallows a failed request", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    await expect(
      renewServerSessionIfDue(makeUser("tok-9")),
    ).resolves.toBeUndefined();
  });
});

describe("restoreClientSession", () => {
  it("signs the client in with the token the server returns", async () => {
    stubFetch(Response.json({ token: "custom-7" }));
    await restoreClientSession();
    expect(signInWithCustomToken).toHaveBeenCalledWith(
      { type: "mock-auth" },
      "custom-7",
    );
  });

  it("reports a restored sign-in", async () => {
    stubFetch(Response.json({ token: "custom-7" }));
    expect(await restoreClientSession()).toBe(true);
  });

  it("reports no sign-in when there is no valid session", async () => {
    stubFetch(Response.json({ error: "No session" }, { status: 401 }));
    expect(await restoreClientSession()).toBe(false);
  });

  it("does not sign in when there is no valid session", async () => {
    stubFetch(Response.json({ error: "No session" }, { status: 401 }));
    await restoreClientSession();
    expect(signInWithCustomToken).not.toHaveBeenCalled();
  });

  it("reports no sign-in when Firebase refuses the token", async () => {
    stubFetch(Response.json({ token: "custom-7" }));
    vi.mocked(signInWithCustomToken).mockRejectedValueOnce(
      new Error("auth/invalid-custom-token"),
    );
    expect(await restoreClientSession()).toBe(false);
  });

  it("does not restore after a sign-out in this browser", async () => {
    noteSignedOut();
    stubFetch(Response.json({ token: "custom-7" }));
    expect(await restoreClientSession()).toBe(false);
  });

  it("renews the session it restores", async () => {
    stubFetch(Response.json({ token: "custom-7" }));
    await restoreClientSession();
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/auth/session",
        expect.objectContaining({
          body: JSON.stringify({ idToken: "restored-tok" }),
        }),
      );
    });
  });
});
