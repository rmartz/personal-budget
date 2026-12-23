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
});
