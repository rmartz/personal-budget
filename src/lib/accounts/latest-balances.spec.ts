import { describe, expect, it } from "vitest";

import { latestAccountBalances } from "@/lib/accounts/latest-balances";

describe("latestAccountBalances", () => {
  it("takes each account's balance from its latest month", () => {
    expect(
      latestAccountBalances([
        { accountBalances: { a1: 100, a2: 7 }, month: "2026-10" },
        { accountBalances: { a1: 250 }, month: "2026-11" },
      ]),
    ).toEqual({
      a1: { amount: 250, month: "2026-11" },
      a2: { amount: 7, month: "2026-10" },
    });
  });

  it("doesn't depend on the order the months come in", () => {
    expect(
      latestAccountBalances([
        { accountBalances: { a1: 250 }, month: "2026-11" },
        { accountBalances: { a1: 100 }, month: "2026-10" },
      ]),
    ).toEqual({ a1: { amount: 250, month: "2026-11" } });
  });

  it("keeps a balance of 0", () => {
    expect(
      latestAccountBalances([{ accountBalances: { a1: 0 }, month: "2026-12" }]),
    ).toEqual({ a1: { amount: 0, month: "2026-12" } });
  });

  it("has no entry for an account with no balance", () => {
    expect(
      latestAccountBalances([{ accountBalances: {}, month: "2026-12" }]),
    ).toEqual({});
  });
});
