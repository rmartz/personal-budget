import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth/account-deletion", () => ({
  authorizeAccountDeletion: vi.fn(),
  deleteAccount: vi.fn(),
}));

import { DELETE } from "@/app/api/account/route";
import {
  authorizeAccountDeletion,
  deleteAccount,
} from "@/server/auth/account-deletion";

const CONFIRMED = JSON.stringify({ confirm: "delete" });

function makeRequest(
  body: string,
  headers: Record<string, string> = { authorization: "Bearer token-a" },
): NextRequest {
  return new NextRequest("http://localhost/api/account", {
    body,
    headers: { "content-type": "application/json", ...headers },
    method: "DELETE",
  });
}

beforeEach(() => {
  vi.mocked(authorizeAccountDeletion).mockResolvedValue({
    kind: "authorized",
    uid: "user-a",
  });
  vi.mocked(deleteAccount).mockResolvedValue();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("DELETE /api/account", () => {
  it("deletes the account the token names", async () => {
    await DELETE(makeRequest(CONFIRMED));
    expect(vi.mocked(deleteAccount).mock.calls[0]?.[0]).toBe("user-a");
  });

  it("answers 200 once deleted", async () => {
    const response = await DELETE(makeRequest(CONFIRMED));
    expect(response.status).toBe(200);
  });

  it("clears the session cookie once deleted", async () => {
    const response = await DELETE(makeRequest(CONFIRMED));
    expect(response.cookies.get("session")?.value).toBe("");
  });

  it("returns 401 without a bearer token", async () => {
    const response = await DELETE(makeRequest(CONFIRMED, {}));
    expect(response.status).toBe(401);
  });

  it("ignores the session cookie, so another site can't send the request", async () => {
    await DELETE(makeRequest(CONFIRMED, { cookie: "session=cookie-value" }));
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it("returns 400 without the confirmation", async () => {
    const response = await DELETE(makeRequest(JSON.stringify({})));
    expect(response.status).toBe(400);
  });

  it("deletes nothing without the confirmation", async () => {
    await DELETE(makeRequest("not json"));
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it("returns 401 for a token that isn't authorized", async () => {
    vi.mocked(authorizeAccountDeletion).mockResolvedValue({
      kind: "unauthorized",
    });
    const response = await DELETE(makeRequest(CONFIRMED));
    expect(response.status).toBe(401);
  });

  it("returns 403 when the sign-in isn't recent", async () => {
    vi.mocked(authorizeAccountDeletion).mockResolvedValue({
      kind: "recent-sign-in-required",
    });
    const response = await DELETE(makeRequest(CONFIRMED));
    expect(response.status).toBe(403);
  });

  it("deletes nothing when the sign-in isn't recent", async () => {
    vi.mocked(authorizeAccountDeletion).mockResolvedValue({
      kind: "recent-sign-in-required",
    });
    await DELETE(makeRequest(CONFIRMED));
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it("counts no custom sign-in as recent outside a local test host", async () => {
    await DELETE(makeRequest(CONFIRMED));
    expect(
      vi.mocked(authorizeAccountDeletion).mock.calls[0]?.[1].localTestUserUid,
    ).toBeUndefined();
  });

  it("passes the bearer token to the authorization check", async () => {
    await DELETE(makeRequest(CONFIRMED));
    expect(vi.mocked(authorizeAccountDeletion).mock.calls[0]?.[0]).toBe(
      "token-a",
    );
  });
});
