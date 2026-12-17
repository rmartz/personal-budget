import { describe, expect, it } from "vitest";

import type { SavingsGoalPurchase } from "@/lib/firebase/schema/savings-goals";
import { computeGoalProgress, goalBarSegments } from "@/lib/goal-progress";

function makePurchase(amount: number, id = "p1"): SavingsGoalPurchase {
  return { id, amount, date: "2026-03-09", transactionId: `txn-${id}` };
}

// Bought for $1,000 with $400 funded so far.
const owed = { targetAmount: 1000, fundedAmount: 400 };

describe("computeGoalProgress — an owed goal", () => {
  it("owes what its ledger purchases cost beyond its funding", () => {
    const progress = computeGoalProgress({
      ...owed,
      purchases: [makePurchase(1000)],
    });
    expect(progress.owedAmount).toBe(600);
  });

  it("shows only its funding as covered", () => {
    const progress = computeGoalProgress({
      ...owed,
      purchases: [makePurchase(1000)],
    });
    expect(progress.coveredAmount).toBe(400);
  });

  it("has nothing currently funded to spend", () => {
    const progress = computeGoalProgress({
      ...owed,
      purchases: [makePurchase(1000)],
    });
    expect(progress.fundedAvailable).toBe(0);
  });

  it("reads as owed", () => {
    const progress = computeGoalProgress({
      ...owed,
      purchases: [makePurchase(1000)],
    });
    expect(progress.standing).toBe("owed");
  });

  it("reads as owed rather than overspent while it owes past its target", () => {
    const progress = computeGoalProgress({
      ...owed,
      purchases: [makePurchase(1500)],
    });
    expect(progress.standing).toBe("owed");
  });

  it("measures its progress against what it spent, past its target", () => {
    const progress = computeGoalProgress({
      targetAmount: 1000,
      fundedAmount: 1000,
      purchases: [makePurchase(2000)],
    });
    expect(progress.fundedPercent).toBe(50);
  });

  it("owes nothing for a purchase not in the ledger", () => {
    const progress = computeGoalProgress({
      ...owed,
      purchases: [{ id: "p1", amount: 1000, date: "2026-03-09" }],
    });
    expect(progress.owedAmount).toBe(0);
  });

  it("owes nothing once repaid", () => {
    const progress = computeGoalProgress({
      targetAmount: 1000,
      fundedAmount: 1500,
      purchases: [makePurchase(1500)],
    });
    expect(progress.standing).toBe("overspent");
  });
});

describe("goalBarSegments — an owed goal", () => {
  it("fills to its funded share of the target, within the target", () => {
    const progress = computeGoalProgress({
      ...owed,
      purchases: [makePurchase(1000)],
    });
    expect(goalBarSegments(progress, 1000)).toEqual({
      funded: 40,
      overspent: 0,
    });
  });

  it("fills past the target only as far as it is repaid", () => {
    // Spent $2,000 on a $1,000 target, $1,500 funded: the bar spans $2,000.
    const progress = computeGoalProgress({
      targetAmount: 1000,
      fundedAmount: 1500,
      purchases: [makePurchase(2000)],
    });
    expect(goalBarSegments(progress, 1000)).toEqual({
      funded: 50,
      overspent: 25,
    });
  });
});
