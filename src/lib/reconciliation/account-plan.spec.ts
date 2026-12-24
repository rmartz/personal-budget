import { describe, expect, it } from "vitest";

import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { calculateAccountPlan } from "@/lib/reconciliation/account-plan";
import type { TierTargets } from "@/lib/reconciliation/tier-targets";

const { LongTerm, ShortTerm } = ReconciliationAccountTier;

const accounts: ReconciliationAccount[] = [
  { id: "checking", name: "Checking", targetFloat: 2000, tier: ShortTerm },
  { id: "mm", name: "Money Market", tier: LongTerm },
  { id: "bonds", name: "Savings Bonds", tier: LongTerm },
];

function planWith(
  accountBalances: Record<string, number>,
  tierTargets: TierTargets,
) {
  return calculateAccountPlan({
    accountBalances,
    accounts,
    expenseAmounts: {},
    expenses: [],
    plannedTargets: tierTargets,
    recommendedInvestment: 0,
    tierTargets,
  });
}

describe("calculateAccountPlan", () => {
  it("moves nothing between two Long-term accounts when no tier needs the money", () => {
    const plan = planWith(
      { bonds: 6000, checking: 2000, mm: 10000 },
      { longTerm: 16000, reserve: 0, shortTerm: 2000 },
    );
    expect(plan.accountTransfers).toEqual([]);
  });

  it("draws a lower tier's shortfall from the largest Long-term account", () => {
    const plan = planWith(
      { bonds: 6000, checking: 500, mm: 10000 },
      { longTerm: 14500, reserve: 0, shortTerm: 2000 },
    );
    expect(plan.accountTransfers).toEqual([
      { amount: 1500, fromAccountId: "mm", toAccountId: "checking" },
    ]);
  });

  it("moves the next Long-term account once the largest is drawn down", () => {
    const plan = planWith(
      { bonds: 6000, checking: 0, mm: 1000 },
      { longTerm: 5000, reserve: 0, shortTerm: 2000 },
    );
    expect(plan.accountTransfers).toEqual([
      { amount: 2000, fromAccountId: "bonds", toAccountId: "checking" },
    ]);
  });

  it("settles each holding's buy through its own account", () => {
    const plan = calculateAccountPlan({
      accountBalances: { bonds: 6000, checking: 2000, mm: 10000 },
      accounts: [
        ...accounts,
        { id: "thrift", name: "Thrift Checking", tier: ShortTerm },
      ],
      expenseAmounts: {},
      expenses: [],
      plannedTargets: { longTerm: 15600, reserve: 0, shortTerm: 2000 },
      recommendedInvestment: 600,
      tierTargets: { longTerm: 15600, reserve: 0, shortTerm: 2000 },
      tradeShares: [
        { amount: 400, settlementAccountId: "mm" },
        { amount: 200, settlementAccountId: "thrift" },
      ],
    });
    expect(plan.tradeSettlements).toEqual([
      { accountId: "mm", amount: 400 },
      { accountId: "thrift", amount: 200 },
    ]);
  });

  it("tops up an account that can't cover its part of the buy", () => {
    const plan = calculateAccountPlan({
      accountBalances: { bonds: 6000, checking: 2000, mm: 10000, thrift: 50 },
      accounts: [
        ...accounts,
        { id: "thrift", name: "Thrift Checking", tier: ShortTerm },
      ],
      expenseAmounts: {},
      expenses: [],
      plannedTargets: { longTerm: 15850, reserve: 0, shortTerm: 2000 },
      recommendedInvestment: 200,
      tierTargets: { longTerm: 15850, reserve: 0, shortTerm: 2000 },
      tradeShares: [{ amount: 200, settlementAccountId: "thrift" }],
    });
    expect(plan.accountTransfers).toEqual([
      { amount: 150, fromAccountId: "mm", toAccountId: "checking" },
      { amount: 150, fromAccountId: "checking", toAccountId: "thrift" },
    ]);
  });
});

describe("calculateAccountPlan — a chosen Primary account (#1212)", () => {
  const twoCheckings: ReconciliationAccount[] = [
    { id: "pursue", name: "Pursue Checking", tier: ShortTerm },
    { id: "thrift", name: "Thrift Checking", tier: ShortTerm },
    { id: "mm", name: "Money Market", tier: LongTerm },
  ];
  const tierTargets = { longTerm: 10000, reserve: 0, shortTerm: 3000 };

  const rent = { id: "rent", name: "Rent", typicalAmount: 1900 };

  function planOf(
    accountBalances: Record<string, number>,
    chosenPrimaryAccountId?: string,
  ) {
    return calculateAccountPlan({
      accountBalances,
      accounts: twoCheckings,
      ...(chosenPrimaryAccountId !== undefined
        ? { chosenPrimaryAccountId }
        : {}),
      expenseAmounts: {},
      expenses: [rent],
      plannedTargets: tierTargets,
      recommendedInvestment: 0,
      tierTargets,
    });
  }

  it("moves an inferred Primary when a low balance is entered", () => {
    expect(
      planOf({ mm: 10000, pursue: 50, thrift: 2500 }).primaryAccountId,
    ).toBe("thrift");
  });

  it("keeps a chosen Primary through the same low balance", () => {
    expect(
      planOf({ mm: 10000, pursue: 50, thrift: 2500 }, "pursue")
        .primaryAccountId,
    ).toBe("pursue");
  });

  it("sends every transfer to or from the chosen Primary", () => {
    const { accountTransfers = [] } = planOf(
      { mm: 10000, pursue: 50, thrift: 2500 },
      "pursue",
    );
    expect(
      accountTransfers.every(
        (t) => t.fromAccountId === "pursue" || t.toAccountId === "pursue",
      ),
    ).toBe(true);
  });

  it("moves an unassigned Expense with an inferred Primary", () => {
    const { accountTargets = [] } = planOf({
      mm: 10000,
      pursue: 50,
      thrift: 2500,
    });
    expect(accountTargets.find((t) => t.accountId === "thrift")?.pays).toBe(
      1900,
    );
  });

  it("keeps an unassigned Expense on the chosen Primary", () => {
    const { accountTargets = [] } = planOf(
      { mm: 10000, pursue: 50, thrift: 2500 },
      "pursue",
    );
    expect(accountTargets.find((t) => t.accountId === "pursue")?.pays).toBe(
      1900,
    );
  });

  it("says a chosen Primary wasn't inferred", () => {
    expect(
      planOf({ mm: 10000, pursue: 50, thrift: 2500 }, "pursue").primaryInferred,
    ).toBe(false);
  });

  it("says a Primary was inferred when none is chosen", () => {
    expect(
      planOf({ mm: 10000, pursue: 50, thrift: 2500 }).primaryInferred,
    ).toBe(true);
  });

  it("infers it when the chosen account isn't in Everyday", () => {
    const plan = planOf({ mm: 10000, pursue: 50, thrift: 2500 }, "mm");
    expect([plan.primaryAccountId, plan.primaryInferred]).toEqual([
      "thrift",
      true,
    ]);
  });

  it("infers it when the chosen account no longer exists", () => {
    const plan = planOf({ mm: 10000, pursue: 50, thrift: 2500 }, "gone");
    expect([plan.primaryAccountId, plan.primaryInferred]).toEqual([
      "thrift",
      true,
    ]);
  });
});
