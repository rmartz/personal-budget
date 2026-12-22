import { describe, expect, it } from "vitest";

import {
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";

const storedBudget = {
  monthlyAmount: 400,
  name: "Groceries",
  priority: 1,
  refills: true,
};

describe("a budget with no cap (#1082)", () => {
  it("reads with no target", () => {
    const budget = firebaseToBudgetLedgerSavingsGoal(
      "groceries",
      "ledger-1",
      storedBudget,
    );
    expect("targetAmount" in budget).toBe(false);
  });

  it("is written with no target", () => {
    const written = budgetLedgerSavingsGoalToFirebase({
      ...storedBudget,
      refills: true,
      closedPeriods: [],
      purchases: [],
    });
    expect("targetAmount" in written).toBe(false);
  });

  it("reads a cap added or removed in its settings history", () => {
    const budget = firebaseToBudgetLedgerSavingsGoal("groceries", "ledger-1", {
      ...storedBudget,
      priorSettings: {
        "2026-02-01": { monthlyAmount: 400, priority: 1, targetAmount: 900 },
      },
    });
    expect(budget.priorSettings).toEqual({
      "2026-02-01": { monthlyAmount: 400, priority: 1, targetAmount: 900 },
    });
  });

  it("is refused with no monthly amount either", () => {
    expect(() =>
      firebaseToBudgetLedgerSavingsGoal("groceries", "ledger-1", {
        name: "Groceries",
        priority: 1,
        refills: true,
      }),
    ).toThrow();
  });
});

describe("a budget saved before allowances", () => {
  it("still reads with a cap and no monthly amount", () => {
    const budget = firebaseToBudgetLedgerSavingsGoal("fuel", "ledger-1", {
      name: "Fuel",
      priority: 1,
      refills: true,
      targetAmount: 100,
    });
    expect(budget.targetAmount).toBe(100);
  });
});

describe("a goal with no target", () => {
  it("is never written", () => {
    expect(() =>
      budgetLedgerSavingsGoalToFirebase({
        name: "Car",
        priority: 1,
        closedPeriods: [],
        purchases: [],
      }),
    ).toThrow();
  });

  it("is refused", () => {
    expect(() =>
      firebaseToBudgetLedgerSavingsGoal("car", "ledger-1", {
        name: "Car",
        priority: 1,
      }),
    ).toThrow();
  });

  it("is refused with no target in its settings history", () => {
    expect(() =>
      firebaseToBudgetLedgerSavingsGoal("car", "ledger-1", {
        name: "Car",
        priority: 1,
        targetAmount: 5000,
        priorSettings: { "2026-02-01": { priority: 2 } },
      }),
    ).toThrow();
  });
});
