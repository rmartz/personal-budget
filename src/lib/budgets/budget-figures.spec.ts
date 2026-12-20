import { describe, expect, it } from "vitest";

import {
  budgetSpentAmounts,
  canSpendFromBudgetOn,
  computeBudgetFigures,
  refillingBudgets,
} from "@/lib/budgets/budget-figures";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

const expense = BudgetLedgerTransactionType.Expense;
const deposit = BudgetLedgerTransactionType.Deposit;

describe("budgetSpentAmounts", () => {
  it("adds up the expenses naming each budget", () => {
    expect(
      budgetSpentAmounts([
        { type: expense, amount: 12.1, goalId: "food" },
        { type: expense, amount: 7.2, goalId: "food" },
        { type: expense, amount: 40, goalId: "fun" },
      ]),
    ).toEqual({ food: 19.3, fun: 40 });
  });

  it("leaves out earmarked deposits", () => {
    expect(
      budgetSpentAmounts([{ type: deposit, amount: 50, goalId: "food" }]),
    ).toEqual({});
  });

  it("leaves out the halves of a moved goal's transfer", () => {
    expect(
      budgetSpentAmounts([
        { type: expense, amount: 50, goalId: "food", transferId: "t1" },
      ]),
    ).toEqual({});
  });

  it("leaves out expenses naming no budget", () => {
    expect(budgetSpentAmounts([{ type: expense, amount: 50 }])).toEqual({});
  });
});

describe("computeBudgetFigures", () => {
  const budget = { fundedAmount: 500, owedAmount: 0, targetAmount: 300 };

  it("leaves what was funded and not spent", () => {
    expect(computeBudgetFigures(budget, 320).leftAmount).toBe(180);
  });

  it("needs what was spent from its amount to refill", () => {
    expect(computeBudgetFigures(budget, 320).toRefillAmount).toBe(120);
  });

  it("gives what is left as a whole percentage of its amount", () => {
    expect(computeBudgetFigures(budget, 320).leftPercent).toBe(60);
  });

  it("leaves nothing once it has spent ahead", () => {
    expect(
      computeBudgetFigures({ ...budget, fundedAmount: 300 }, 400).leftAmount,
    ).toBe(0);
  });

  it("shows what it owes as spent ahead", () => {
    expect(
      computeBudgetFigures({ ...budget, owedAmount: 25 }, 0).spentAheadAmount,
    ).toBe(25);
  });
});

describe("canSpendFromBudgetOn", () => {
  const budget = { createdAt: "2026-03-10" };

  it("allows spending on the day it was created", () => {
    expect(canSpendFromBudgetOn(budget, "2026-03-10")).toBe(true);
  });

  it("refuses spending dated before it was created", () => {
    expect(canSpendFromBudgetOn(budget, "2026-03-09")).toBe(false);
  });
});

describe("refillingBudgets", () => {
  const full = {
    id: "full",
    fundedAmount: 300,
    owedAmount: 0,
    targetAmount: 300,
  };
  const spent = { ...full, id: "spent" };

  it("keeps a budget its spending left below its amount", () => {
    expect(
      refillingBudgets(
        [full, spent],
        [{ type: expense, amount: 50, goalId: "spent" }],
      ).map((b) => b.id),
    ).toEqual(["spent"]);
  });

  it("leaves out a deleted budget", () => {
    expect(
      refillingBudgets(
        [{ ...spent, closedAt: "2026-03-01" }],
        [{ type: expense, amount: 50, goalId: "spent" }],
      ),
    ).toEqual([]);
  });
});
