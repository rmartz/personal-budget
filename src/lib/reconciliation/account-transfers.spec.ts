import { describe, expect, it } from "vitest";

import type { AccountTarget } from "@/lib/reconciliation/account-targets";
import { calculateAccountTransfers } from "@/lib/reconciliation/account-transfers";

function target(accountId: string, amount: number): AccountTarget {
  return { accountId, float: 0, holds: 0, pays: amount, target: amount };
}

describe("calculateAccountTransfers", () => {
  it("fills an account short of its target from the primary account", () => {
    expect(
      calculateAccountTransfers({
        accountBalances: { a: 500, hub: 2000 },
        accountTargets: [target("hub", 1500), target("a", 1000)],
        primaryAccountId: "hub",
        recommendedInvestment: 0,
        tradeAccountId: "hub",
      }),
    ).toEqual([{ amount: 500, fromAccountId: "hub", toAccountId: "a" }]);
  });

  it("sends what an account holds above its target to the primary account", () => {
    expect(
      calculateAccountTransfers({
        accountBalances: { a: 1500, hub: 1000 },
        accountTargets: [target("hub", 1500), target("a", 1000)],
        primaryAccountId: "hub",
        recommendedInvestment: 0,
        tradeAccountId: "hub",
      }),
    ).toEqual([{ amount: 500, fromAccountId: "a", toAccountId: "hub" }]);
  });

  it("routes two accounts of one tier through the primary account", () => {
    expect(
      calculateAccountTransfers({
        accountBalances: { a: 1500, b: 500, hub: 3000 },
        accountTargets: [
          target("hub", 3000),
          target("a", 1000),
          target("b", 1000),
        ],
        primaryAccountId: "hub",
        recommendedInvestment: 0,
        tradeAccountId: "hub",
      }),
    ).toEqual([
      { amount: 500, fromAccountId: "a", toAccountId: "hub" },
      { amount: 500, fromAccountId: "hub", toAccountId: "b" },
    ]);
  });

  it("counts the trade's account after the buy leaves it", () => {
    expect(
      calculateAccountTransfers({
        accountBalances: { hub: 1000, mm: 5000 },
        accountTargets: [target("hub", 1000), target("mm", 4000)],
        primaryAccountId: "hub",
        recommendedInvestment: 1000,
        tradeAccountId: "mm",
      }),
    ).toEqual([]);
  });

  it("recommends nothing for accounts already on target", () => {
    expect(
      calculateAccountTransfers({
        accountBalances: { a: 1000, hub: 1500 },
        accountTargets: [target("hub", 1500), target("a", 1000)],
        primaryAccountId: "hub",
        recommendedInvestment: 0,
        tradeAccountId: "hub",
      }),
    ).toEqual([]);
  });
});
