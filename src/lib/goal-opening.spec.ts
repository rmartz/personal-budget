import { describe, expect, it } from "vitest";

import { budgetLedgerTransactionToFirebase } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import { editGoalOpeningIn, goalOpeningFreeMoney } from "@/lib/goal-opening";
import type { StoredUserData } from "@/lib/user-data";

const TODAY = "2026-03-12";
const NOW = new Date("2026-03-12T12:00:00Z");

const trip = makeGoal({
  id: "trip",
  priority: 1,
  targetAmount: 2000,
  openingAmount: 500,
  createdAt: "2026-03-10",
});

function stored(
  goal: BudgetLedgerSavingsGoal,
  extra: Partial<StoredUserData> = {},
  transactions = [makeDeposit("2026-03-01", 1200)],
): StoredUserData {
  return {
    budgetLedgerSavingsGoals: {
      ledger: { [goal.id]: budgetLedgerSavingsGoalToFirebase(goal) },
    },
    budgetLedgerTransactions: {
      ledger: Object.fromEntries(
        transactions.map((tx) => [
          tx.id,
          budgetLedgerTransactionToFirebase(tx),
        ]),
      ),
    },
    ...extra,
  };
}

function edit(data: StoredUserData, openingAmount: number) {
  return editGoalOpeningIn(
    data,
    "ledger",
    "trip",
    { name: "Trip", openingAmount, targetAmount: 2000 },
    TODAY,
    NOW,
  );
}

describe("goalOpeningFreeMoney", () => {
  it("is what the ledger had free when the goal was created", () => {
    const deposits = [
      makeDeposit("2026-03-01", 1200),
      makeDeposit("2026-03-11", 300),
    ];
    expect(goalOpeningFreeMoney([trip], deposits, "trip")).toBe(1200);
  });

  it("is nothing once an earlier goal took the free money below zero", () => {
    const bike = makeGoal({
      id: "bike",
      priority: 2,
      targetAmount: 2000,
      openingAmount: 1500,
      createdAt: "2026-03-05",
    });
    const deposits = [makeDeposit("2026-03-01", 1200)];
    expect(goalOpeningFreeMoney([bike, trip], deposits, "trip")).toBe(0);
  });
});

describe("editGoalOpeningIn", () => {
  it("changes it during the month the goal was created", () => {
    const goals = edit(stored(trip), 800)?.budgetLedgerSavingsGoals;
    expect(goals?.["ledger"]?.["trip"]?.openingAmount).toBe(800);
  });

  it("removes it at $0", () => {
    const goals = edit(stored(trip), 0)?.budgetLedgerSavingsGoals;
    expect(goals?.["ledger"]?.["trip"]).not.toHaveProperty("openingAmount");
  });

  it("refuses once that month has a closed snapshot", () => {
    const closed = { reconciliations: { "2026-03": { closed: {} } } };
    expect(edit(stored(trip, closed), 800)).toBeUndefined();
  });

  it("refuses once a transaction names the goal", () => {
    const spent = [makeExpense("2026-03-11", 20, { goalId: "trip" })];
    expect(edit(stored(trip, {}, spent), 800)).toBeUndefined();
  });

  it("refuses for a budget", () => {
    expect(edit(stored({ ...trip, refills: true }), 800)).toBeUndefined();
  });

  // The replay caps an opening by the target on the creation day.
  it("opens with the amount when the same edit raises the target", () => {
    const small = { ...trip, targetAmount: 500, openingAmount: undefined };
    const data = editGoalOpeningIn(
      stored(small, {}, [makeDeposit("2026-03-01", 1800)]),
      "ledger",
      "trip",
      { name: "Trip", openingAmount: 1500, targetAmount: 2000 },
      TODAY,
      NOW,
    );
    const goals = Object.entries(
      data?.budgetLedgerSavingsGoals?.["ledger"] ?? {},
    ).map(([id, entry]) =>
      firebaseToBudgetLedgerSavingsGoal(id, "ledger", entry),
    );
    const { opened } = computeLedgerGoalFunding(goals, [
      makeDeposit("2026-03-01", 1800),
    ]);
    expect(opened["trip"]).toBe(1500);
  });
});
