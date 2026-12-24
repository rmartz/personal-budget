import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { requestAccountDeletion } from "@/services/account-deletion";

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
    expect(init.body).toBe(JSON.stringify({ confirm: "delete" }));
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
