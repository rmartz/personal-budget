import { describe, expect, it } from "vitest";

import {
  budgetsMonthlyDraw,
  budgetSpentAmounts,
  canSpendFromBudgetOn,
  computeBudgetFigures,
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
  // $160 collected in all, $60 of it in March; $70 spent.
  const budget = {
    collected: [
      { amount: 100, month: "2026-02" },
      { amount: 60, month: "2026-03" },
    ],
    fundedAmount: 160,
    targetAmount: 200,
  };

  it("makes what carried in, less spending, available now", () => {
    expect(computeBudgetFigures(budget, 70, "2026-03").availableAmount).toBe(
      30,
    );
  });

  it("shows this month's collection as collecting for next month", () => {
    expect(computeBudgetFigures(budget, 70, "2026-03").collectingAmount).toBe(
      60,
    );
  });

  it("makes last month's collection available once the month turns", () => {
    expect(computeBudgetFigures(budget, 70, "2026-04").availableAmount).toBe(
      90,
    );
  });

  it("keeps a later month's collection, dated ahead, from spending now", () => {
    // A deposit dated in April already collected $25 of April's amount.
    const ahead = {
      ...budget,
      collected: [...budget.collected, { amount: 25, month: "2026-04" }],
      fundedAmount: 185,
    };
    expect(computeBudgetFigures(ahead, 70, "2026-03")).toMatchObject({
      availableAmount: 30,
      collectingAmount: 85,
    });
  });

  it("goes below zero when it spends more than is available", () => {
    expect(computeBudgetFigures(budget, 130, "2026-03")).toMatchObject({
      availableAmount: -30,
      spentAheadAmount: 30,
    });
  });

  it("counts both parts towards its cap", () => {
    expect(computeBudgetFigures(budget, 70, "2026-03").heldPercent).toBe(45);
  });
});

describe("budgetsMonthlyDraw", () => {
  // Holds $40 of its $300 target: $100 collected, $60 spent.
  const movies = {
    closedAt: undefined,
    fundedAmount: 100,
    id: "movies",
    monthlyAmount: 60,
    targetAmount: 300,
  };
  const spent = { movies: 60 };

  it("takes each open budget's monthly amount", () => {
    expect(budgetsMonthlyDraw([movies], spent)).toBe(60);
  });

  it("takes no more than a budget's room below its target", () => {
    // $280 held of $300 leaves room for $20 of the $60.
    const nearlyFull = { ...movies, fundedAmount: 340 };
    expect(budgetsMonthlyDraw([nearlyFull], spent)).toBe(20);
  });

  it("takes all the room of a budget with no monthly amount", () => {
    const unlimited = { ...movies, monthlyAmount: undefined };
    expect(budgetsMonthlyDraw([unlimited], spent)).toBe(260);
  });

  it("takes nothing for a closed budget", () => {
    const closed = { ...movies, closedAt: "2026-03-01" };
    expect(budgetsMonthlyDraw([closed], spent)).toBe(0);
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
