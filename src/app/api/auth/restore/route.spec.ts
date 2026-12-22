import { FirebaseAuthError } from "firebase-admin/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  getAdminAuth: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

import { cookies } from "next/headers";

import { POST } from "@/app/api/auth/restore/route";
import { getAdminAuth } from "@/lib/firebase/admin";

const verifySessionCookie = vi.fn();
const createCustomToken = vi.fn();

function withSessionCookie(value: string | undefined): void {
  vi.mocked(cookies).mockResolvedValue({
    get: () => (value === undefined ? undefined : { value }),
  } as never);
}

beforeEach(() => {
  vi.mocked(getAdminAuth).mockReturnValue({
    createCustomToken,
    verifySessionCookie,
  } as never);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/auth/restore", () => {
  it("returns a custom token for the session's user", async () => {
    withSessionCookie("session-cookie-value");
    verifySessionCookie.mockResolvedValue({ uid: "uid-42" });
    createCustomToken.mockResolvedValue("custom-token-42");
    const response = await POST();
    expect(await response.json()).toEqual({ token: "custom-token-42" });
  });

  it("mints the token for the uid the cookie names", async () => {
    withSessionCookie("session-cookie-value");
    verifySessionCookie.mockResolvedValue({ uid: "uid-42" });
    createCustomToken.mockResolvedValue("custom-token-42");
    await POST();
    expect(createCustomToken).toHaveBeenCalledWith("uid-42");
  });

  it("checks the cookie for revocation", async () => {
    withSessionCookie("session-cookie-value");
    verifySessionCookie.mockResolvedValue({ uid: "uid-42" });
    createCustomToken.mockResolvedValue("custom-token-42");
    await POST();
    expect(verifySessionCookie).toHaveBeenCalledWith(
      "session-cookie-value",
      true,
    );
  });

  it("returns 401 without a session cookie", async () => {
    withSessionCookie(undefined);
    const response = await POST();
    expect(response.status).toBe(401);
  });

  it.each([
    "argument-error",
    "session-cookie-expired",
    "session-cookie-revoked",
    "user-disabled",
    "user-not-found",
  ])("returns 401 when Firebase rejects the cookie with %s", async (code) => {
    withSessionCookie("stale-cookie");
    verifySessionCookie.mockRejectedValue(
      new FirebaseAuthError({ code, message: "bad cookie" }),
    );
    const response = await POST();
    expect(response.status).toBe(401);
  });

  it("rethrows errors that are not cookie rejections", async () => {
    withSessionCookie("session-cookie-value");
    const configError = new Error("Service account is missing");
    verifySessionCookie.mockRejectedValue(configError);
    await expect(POST()).rejects.toBe(configError);
  });
});
