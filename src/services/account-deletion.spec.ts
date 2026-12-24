import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ACCOUNT_DELETION_CONFIRMATION } from "@/lib/account-deletion";
import {
  deleteAccountWithToken,
  requestAccountDeletion,
} from "@/services/account-deletion";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("requestAccountDeletion", () => {
  it("names the user by the ID token", async () => {
    fetchMock.mockResolvedValue(new Response("{}"));
    await requestAccountDeletion("token-a");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer token-a",
    );
  });

  it("confirms the deletion in the body", async () => {
    fetchMock.mockResolvedValue(new Response("{}"));
    await requestAccountDeletion("token-a");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.body).toBe(
      JSON.stringify({ confirm: ACCOUNT_DELETION_CONFIRMATION }),
    );
  });

  it("reports a deleted account", async () => {
    fetchMock.mockResolvedValue(new Response("{}"));
    expect(await requestAccountDeletion("token-a")).toBe("deleted");
  });

  it("reports a 403 as needing a recent sign-in", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 403 }));
    expect(await requestAccountDeletion("token-a")).toBe("sign-in-required");
  });

  it("reports a refused token as needing a sign-in", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    expect(await requestAccountDeletion("token-a")).toBe("sign-in-required");
  });

  it("reports a server error as failed", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));
    expect(await requestAccountDeletion("token-a")).toBe("failed");
  });

  it("reports a network error as failed", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect(await requestAccountDeletion("token-a")).toBe("failed");
  });
});

function bearerOf(call: number): string | null {
  const init = fetchMock.mock.calls[call]?.[1] as RequestInit;
  return new Headers(init.headers).get("authorization");
}

describe("deleteAccountWithToken", () => {
  it("uses a fresh token when none is held", async () => {
    fetchMock.mockResolvedValue(new Response("{}"));
    await deleteAccountWithToken(undefined, () => Promise.resolve("fresh"));
    expect(bearerOf(0)).toBe("Bearer fresh");
  });

  it("holds the token of a failed try", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));
    expect(
      await deleteAccountWithToken(undefined, () => Promise.resolve("fresh")),
    ).toEqual({ held: "fresh", result: "failed" });
  });

  it("retries with the held token, not a fresh one", async () => {
    fetchMock.mockResolvedValue(new Response("{}"));
    const getFreshToken = vi.fn(() => Promise.resolve("fresh"));
    await deleteAccountWithToken("held", getFreshToken);
    expect({ bearer: bearerOf(0), fresh: getFreshToken.mock.calls }).toEqual({
      bearer: "Bearer held",
      fresh: [],
    });
  });

  it("tries a fresh token once the held one is refused", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValue(new Response("{}"));
    expect(
      await deleteAccountWithToken("held", () => Promise.resolve("fresh")),
    ).toEqual({ held: undefined, result: "deleted" });
  });

  it("reports a failure when a disabled account can't get a fresh token", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    expect(
      await deleteAccountWithToken("held", () =>
        Promise.reject(new Error("auth/user-disabled")),
      ),
    ).toEqual({ held: undefined, result: "failed" });
  });
});
