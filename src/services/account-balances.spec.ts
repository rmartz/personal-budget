import { afterEach, describe, expect, it, vi } from "vitest";

import { getAccountBalances } from "@/services/account-balances";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => {
  vi.clearAllMocks();
});

describe("getAccountBalances", () => {
  it("returns the balances from the API", async () => {
    const body = {
      balances: { a1: { amount: 12, month: "2026-12" } },
      cardBalances: {
        c1: { statementBalance: { amount: 340, month: "2026-11" } },
      },
    };
    fetchMock.mockResolvedValue(Response.json(body));
    expect(await getAccountBalances()).toEqual(body);
  });

  it("throws when the request fails", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    await expect(getAccountBalances()).rejects.toThrow("500");
  });
});
