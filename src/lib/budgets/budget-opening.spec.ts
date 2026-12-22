import { describe, expect, it } from "vitest";

import {
  budgetOpeningAmount,
  budgetOpeningFreeMoney,
  budgetStartingAmount,
} from "@/lib/budgets/budget-opening";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const NOW = new Date(2026, 2, 10, 12, 0);

describe("budgetOpeningAmount", () => {
  it("asks for its monthly amount", () => {
    expect(budgetOpeningAmount({ monthlyAmount: 60, targetAmount: 300 })).toBe(
      60,
    );
  });

  it("asks for its monthly amount with no cap (#1082)", () => {
    expect(budgetOpeningAmount({ monthlyAmount: 80 })).toBe(80);
  });

  it("asks for no more than its cap", () => {
    expect(budgetOpeningAmount({ monthlyAmount: 80, targetAmount: 50 })).toBe(
      50,
    );
  });
});

describe("budgetStartingAmount", () => {
  const budget = { monthlyAmount: 60, targetAmount: 300 };

  it("starts with its monthly amount when free money covers it", () => {
    expect(budgetStartingAmount(budget, 500)).toBe(60);
  });

  it("starts with the free money there is when it is less", () => {
    expect(budgetStartingAmount(budget, 40)).toBe(40);
  });

  it("starts at zero when the ledger is overspent", () => {
    expect(budgetStartingAmount(budget, -25)).toBe(0);
  });
});

describe("budgetOpeningFreeMoney", () => {
  it("is the money no goal holds", () => {
    const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 150 });
    expect(
      budgetOpeningFreeMoney([roof], [makeDeposit("2026-03-01", 200)], NOW),
    ).toBe(50);
  });

  it("is zero when the ledger is overspent", () => {
    expect(
      budgetOpeningFreeMoney([], [makeExpense("2026-03-01", 25)], NOW),
    ).toBe(0);
  });

  it("leaves out deposits dated after now", () => {
    expect(
      budgetOpeningFreeMoney(
        [],
        [makeDeposit("2026-03-01", 30), makeDeposit("2026-03-20", 500)],
        NOW,
      ),
    ).toBe(30);
  });
});
