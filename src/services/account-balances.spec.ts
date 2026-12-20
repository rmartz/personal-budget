import { afterEach, describe, expect, it, vi } from "vitest";

import { getAccountBalances } from "@/services/account-balances";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => {
  vi.clearAllMocks();
});

describe("getAccountBalances", () => {
  it("returns the balances from the API", async () => {
    const balances = { a1: { amount: 12, month: "2026-12" } };
    fetchMock.mockResolvedValue(Response.json({ balances }));
    expect(await getAccountBalances()).toEqual(balances);
  });

  it("throws when the request fails", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    await expect(getAccountBalances()).rejects.toThrow("500");
  });
});
