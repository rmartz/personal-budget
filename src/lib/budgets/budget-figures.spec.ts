import { describe, expect, it } from "vitest";

import {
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
  // $160 collected in all, $60 of it for April; $70 spent.
  const budget = {
    collected: [
      { amount: 100, month: "2026-03" },
      { amount: 60, month: "2026-04" },
    ],
    fundedAmount: 160,
    targetAmount: 200,
  };

  it("makes what carried in, less spending, available now", () => {
    expect(computeBudgetFigures(budget, 70, "2026-03").availableAmount).toBe(
      30,
    );
  });

  it("measures a budget with no cap against its monthly amount (#1082)", () => {
    // It holds $90, past the $60 a capped budget fills at; April's $60 of
    // its $80 a month is collected.
    const groceries = { ...budget, monthlyAmount: 80, targetAmount: undefined };
    expect(computeBudgetFigures(groceries, 70, "2026-03").fundedPercent).toBe(
      75,
    );
  });

  it("shows what it collected for next month as collecting", () => {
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
    // A deposit dated in April already collected $25 of May's amount.
    const ahead = {
      ...budget,
      collected: [...budget.collected, { amount: 25, month: "2026-05" }],
      fundedAmount: 185,
    };
    expect(computeBudgetFigures(ahead, 70, "2026-03")).toMatchObject({
      availableAmount: 30,
      collectingAmount: 85,
    });
  });

  it("makes what it collected for this month, catching up, spendable now (#1156)", () => {
    // $60 for March, which it was short, and $60 for April.
    const caughtUp = {
      collected: [
        { amount: 60, month: "2026-03" },
        { amount: 60, month: "2026-04" },
      ],
      fundedAmount: 120,
      targetAmount: 200,
    };
    expect(computeBudgetFigures(caughtUp, 0, "2026-03")).toMatchObject({
      availableAmount: 60,
      collectingAmount: 60,
    });
  });

  it("goes below zero when it spends more than is available", () => {
    expect(computeBudgetFigures(budget, 130, "2026-03")).toMatchObject({
      availableAmount: -30,
      spentAheadAmount: 30,
    });
  });

  it("starts next month with its collection less what it spent ahead", () => {
    // $60 collected for April, $30 of it spent ahead.
    expect(computeBudgetFigures(budget, 130, "2026-03").nextMonthAmount).toBe(
      30,
    );
  });

  it("starts next month with its whole collection when nothing is ahead", () => {
    expect(computeBudgetFigures(budget, 70, "2026-03").nextMonthAmount).toBe(
      60,
    );
  });

  describe("fundedPercent", () => {
    it("measures this month's collection against its monthly amount", () => {
      const monthly = { ...budget, monthlyAmount: 80 };
      expect(computeBudgetFigures(monthly, 70, "2026-03").fundedPercent).toBe(
        75,
      );
    });

    it("is full once it has collected its monthly amount", () => {
      // $60 collected for next month, of $60 a month, though $40 below its cap.
      const monthly = { ...budget, monthlyAmount: 60 };
      expect(computeBudgetFigures(monthly, 0, "2026-03").fundedPercent).toBe(
        100,
      );
    });

    it("is full once it holds its cap, whatever it collected", () => {
      // Nothing collected for May: it already held its $200 cap.
      const full = { ...budget, fundedAmount: 200, monthlyAmount: 60 };
      expect(computeBudgetFigures(full, 0, "2026-04").fundedPercent).toBe(100);
    });

    it("is unchanged by spending within what is available", () => {
      const monthly = { ...budget, monthlyAmount: 60 };
      expect(
        computeBudgetFigures(monthly, 70, "2026-03").spentAheadPercent,
      ).toBe(0);
    });

    it("marks the part of next month that spending ahead takes", () => {
      // $130 spent of $100 available: $30 of March's $60 is taken.
      const monthly = { ...budget, monthlyAmount: 60 };
      expect(computeBudgetFigures(monthly, 130, "2026-03")).toMatchObject({
        fundedPercent: 100,
        spentAheadPercent: 50,
      });
    });

    it("marks no more than it collected", () => {
      // $200 spent of $100 available: all $60 collected is taken.
      const monthly = { ...budget, monthlyAmount: 60 };
      expect(
        computeBudgetFigures(monthly, 200, "2026-03").spentAheadPercent,
      ).toBe(100);
    });

    it("measures what it holds against its cap with no monthly amount", () => {
      expect(computeBudgetFigures(budget, 70, "2026-03").fundedPercent).toBe(
        45,
      );
    });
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
