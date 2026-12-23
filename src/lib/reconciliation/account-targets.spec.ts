import { describe, expect, it } from "vitest";

import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import type { AccountTargetInputs } from "@/lib/reconciliation/account-target-types";
import { calculateAccountTargets } from "@/lib/reconciliation/account-targets";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

function account(
  id: string,
  tier: ReconciliationAccountTier,
  targetFloat?: number,
): ReconciliationAccount {
  return {
    id,
    name: id,
    tier,
    ...(targetFloat !== undefined ? { targetFloat } : {}),
  };
}

const tiers = { longTerm: 5000, reserve: 2000, shortTerm: 1500 };

function targetsOf(overrides: Partial<AccountTargetInputs> = {}) {
  return calculateAccountTargets({
    accountBalances: {},
    accounts: [],
    expenseAmounts: {},
    expenses: [],
    plannedTargets: overrides.tierTargets ?? tiers,
    recommendedInvestment: 0,
    tierTargets: tiers,
    ...overrides,
  });
}

function targetOf(
  result: ReturnType<typeof calculateAccountTargets>,
  id: string,
) {
  return result.accountTargets.find((t) => t.accountId === id);
}

describe("calculateAccountTargets", () => {
  it("gives a lone account its whole tier's target", () => {
    const result = targetsOf({
      accounts: [
        account("everyday", ShortTerm, 500),
        account("savings", Reserve, 2000),
        account("mm", LongTerm),
      ],
      expenses: [{ id: "rent", name: "Rent", typicalAmount: 1000 }],
    });
    expect(result.accountTargets.map((t) => t.target)).toEqual([
      1500, 2000, 5000,
    ]);
  });

  it("adds a bill to the Everyday account that pays it", () => {
    const result = targetsOf({
      accountBalances: { a: 900, b: 100 },
      accounts: [account("a", ShortTerm, 250), account("b", ShortTerm, 250)],
      expenses: [
        { id: "rent", name: "Rent", payingAccountId: "b", typicalAmount: 1000 },
      ],
      tierTargets: { longTerm: 0, reserve: 0, shortTerm: 1500 },
    });
    expect(targetOf(result, "b")).toEqual({
      accountId: "b",
      float: 250,
      holds: 0,
      pays: 1000,
      target: 1250,
      tier: ShortTerm,
    });
  });

  it("puts an unassigned bill on the Everyday account with the largest balance", () => {
    const result = targetsOf({
      accountBalances: { a: 100, b: 900 },
      accounts: [account("a", ShortTerm, 250), account("b", ShortTerm, 250)],
      expenses: [{ id: "rent", name: "Rent", typicalAmount: 1000 }],
    });
    expect(targetOf(result, "b")?.pays).toBe(1000);
  });

  it("treats a paying account outside Everyday as unassigned", () => {
    const result = targetsOf({
      accountBalances: { a: 900, b: 100 },
      accounts: [
        account("a", ShortTerm, 250),
        account("b", ShortTerm, 250),
        account("savings", Reserve, 2000),
      ],
      expenses: [
        {
          id: "rent",
          name: "Rent",
          payingAccountId: "savings",
          typicalAmount: 1000,
        },
      ],
    });
    expect(targetOf(result, "a")?.pays).toBe(1000);
  });

  it("uses the entered amount over the expected one", () => {
    const result = targetsOf({
      accounts: [account("a", ShortTerm, 300)],
      expenseAmounts: { rent: 1200 },
      expenses: [{ id: "rent", name: "Rent", typicalAmount: 1000 }],
      tierTargets: { longTerm: 0, reserve: 0, shortTerm: 1500 },
    });
    expect(targetOf(result, "a")?.pays).toBe(1200);
  });

  it("leaves out an expense charged to a card", () => {
    const result = targetsOf({
      accounts: [account("a", ShortTerm, 1500)],
      expenses: [{ cardId: "card", id: "gym", name: "Gym", typicalAmount: 50 }],
    });
    expect(targetOf(result, "a")?.pays).toBe(0);
  });

  it("holds a card's pending charges in its reserve account", () => {
    const result = targetsOf({
      accountBalances: { s1: 900, s2: 100 },
      accounts: [account("s1", Reserve, 900), account("s2", Reserve, 900)],
      expenses: [
        {
          id: "card:visa:pending",
          inReserve: true,
          name: "Visa",
          reserveAccountId: "s2",
          typicalAmount: 200,
        },
      ],
      tierTargets: { longTerm: 0, reserve: 2000, shortTerm: 0 },
    });
    expect(targetOf(result, "s2")?.holds).toBe(200);
  });

  it("keeps each Long-term balance when the tier is at its target", () => {
    const result = targetsOf({
      accountBalances: { big: 4000, small: 1000 },
      accounts: [account("big", LongTerm), account("small", LongTerm, 300)],
      tierTargets: { longTerm: 5000, reserve: 0, shortTerm: 0 },
    });
    expect(result.accountTargets.map((t) => t.target)).toEqual([4000, 1000]);
  });

  it("puts a tier's shortfall on its largest balance", () => {
    const result = targetsOf({
      accountBalances: { big: 4000, small: 1000 },
      accounts: [account("big", LongTerm), account("small", LongTerm)],
      tierTargets: { longTerm: 5600, reserve: 0, shortTerm: 0 },
    });
    expect(result.accountTargets.map((t) => t.target)).toEqual([4600, 1000]);
  });

  it("gives a tier's excess from its largest balance first", () => {
    const result = targetsOf({
      accountBalances: { big: 4000, small: 1000 },
      accounts: [account("big", LongTerm), account("small", LongTerm)],
      tierTargets: { longTerm: 2000, reserve: 0, shortTerm: 0 },
    });
    expect(result.accountTargets.map((t) => t.target)).toEqual([1000, 1000]);
  });

  it("keeps an account's float when its tier gives money", () => {
    const result = targetsOf({
      accountBalances: { big: 4000, small: 1000 },
      accounts: [account("big", LongTerm, 1500), account("small", LongTerm)],
      tierTargets: { longTerm: 2000, reserve: 0, shortTerm: 0 },
    });
    expect(result.accountTargets.map((t) => t.target)).toEqual([1500, 500]);
  });

  it("counts the settling account's balance after the trade", () => {
    const result = targetsOf({
      accountBalances: { big: 4000, small: 1000 },
      accounts: [account("big", LongTerm), account("small", LongTerm)],
      recommendedInvestment: 500,
      tierTargets: { longTerm: 4500, reserve: 0, shortTerm: 0 },
    });
    expect(result.accountTargets.map((t) => t.target)).toEqual([3500, 1000]);
  });

  it("makes the Everyday account with the highest target the primary account", () => {
    const result = targetsOf({
      accounts: [
        account("small", ShortTerm, 500),
        account("large", ShortTerm, 1000),
        account("mm", LongTerm),
      ],
    });
    expect(result.primaryAccountId).toBe("large");
  });

  it("passes over a higher target outside Everyday for the primary account", () => {
    const result = targetsOf({
      accounts: [account("everyday", ShortTerm, 1500), account("mm", LongTerm)],
    });
    expect(result.primaryAccountId).toBe("everyday");
  });

  it("makes the highest target of any tier primary when Everyday has no account", () => {
    const result = targetsOf({
      accounts: [account("savings", Reserve, 2000), account("mm", LongTerm)],
    });
    expect(result.primaryAccountId).toBe("mm");
  });

  it("breaks a tie for primary by name", () => {
    const result = targetsOf({
      accounts: [account("b", ShortTerm, 750), account("a", ShortTerm, 750)],
      tierTargets: { longTerm: 0, reserve: 0, shortTerm: 1500 },
    });
    expect(result.primaryAccountId).toBe("a");
  });

  it("keeps Savings' target on the primary account when Savings has none", () => {
    const result = targetsOf({
      accounts: [account("everyday", ShortTerm, 1500), account("mm", LongTerm)],
    });
    expect(targetOf(result, "everyday")).toEqual({
      accountId: "everyday",
      float: 1500,
      holds: 2000,
      pays: 0,
      target: 3500,
      tier: ShortTerm,
    });
  });

  it("keeps Long-term's target on Savings' largest balance when Long-term has none", () => {
    const result = targetsOf({
      accountBalances: { big: 900, small: 100 },
      accounts: [
        account("everyday", ShortTerm, 1500),
        account("small", Reserve, 1000),
        account("big", Reserve, 1000),
      ],
    });
    expect(targetOf(result, "big")).toEqual({
      accountId: "big",
      float: 1000,
      holds: 5000,
      pays: 0,
      target: 6000,
      tier: Reserve,
    });
  });

  it("keeps Long-term's target on the primary account when Savings has none either", () => {
    const result = targetsOf({
      accounts: [account("everyday", ShortTerm, 1500)],
    });
    expect(targetOf(result, "everyday")?.holds).toBe(7000);
  });

  it("puts Everyday's target on the primary account when Everyday has none", () => {
    const result = targetsOf({
      accounts: [account("savings", Reserve, 2000), account("mm", LongTerm)],
    });
    expect(targetOf(result, "mm")?.pays).toBe(1500);
  });

  it("takes a gap from the account with the highest target first", () => {
    const result = targetsOf({
      accounts: [account("a", ShortTerm, 1000), account("b", ShortTerm, 500)],
      plannedTargets: { longTerm: 0, reserve: 0, shortTerm: 300 },
      tierTargets: { longTerm: 0, reserve: 0, shortTerm: 1500 },
    });
    expect(result.accountTargets.map((t) => t.target)).toEqual([0, 300]);
  });

  it("settles the trade from Long-term's account with the largest balance", () => {
    const result = targetsOf({
      accountBalances: { big: 4000, small: 1000 },
      accounts: [account("small", LongTerm), account("big", LongTerm)],
    });
    expect(result.tradeAccountId).toBe("big");
  });

  it("settles the trade from Savings' largest balance when Long-term has none", () => {
    const result = targetsOf({
      accountBalances: { big: 900, small: 100 },
      accounts: [
        account("everyday", ShortTerm, 1500),
        account("small", Reserve),
        account("big", Reserve),
      ],
    });
    expect(result.tradeAccountId).toBe("big");
  });

  it("settles the trade from the primary account when Long-term and Savings have none", () => {
    const result = targetsOf({
      accounts: [account("everyday", ShortTerm, 1500)],
    });
    expect(result.tradeAccountId).toBe("everyday");
  });
});
