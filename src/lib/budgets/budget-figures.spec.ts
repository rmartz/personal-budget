import { describe, expect, it } from "vitest";

import {
  budgetAvailableAmounts,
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
        { type: expense, amount: 12.1, date: "2026-03-02", goalId: "food" },
        { type: expense, amount: 7.2, date: "2026-02-27", goalId: "food" },
        { type: expense, amount: 40, date: "2026-03-05", goalId: "fun" },
      ]),
    ).toEqual({ food: 19.3, fun: 40 });
  });

  it("leaves out earmarked deposits", () => {
    expect(
      budgetSpentAmounts([
        { type: deposit, amount: 50, date: "2026-03-02", goalId: "food" },
      ]),
    ).toEqual({});
  });

  it("leaves out the halves of a moved goal's transfer", () => {
    expect(
      budgetSpentAmounts([
        {
          type: expense,
          amount: 50,
          date: "2026-03-02",
          goalId: "food",
          transferId: "t1",
        },
      ]),
    ).toEqual({});
  });

  it("counts only a month's expenses when given one (#1156)", () => {
    expect(
      budgetSpentAmounts(
        [
          { type: expense, amount: 12.1, date: "2026-03-02", goalId: "food" },
          { type: expense, amount: 7.2, date: "2026-02-27", goalId: "food" },
        ],
        "2026-03",
      ),
    ).toEqual({ food: 12.1 });
  });

  it("leaves out expenses naming no budget", () => {
    expect(
      budgetSpentAmounts([{ type: expense, amount: 50, date: "2026-03-02" }]),
    ).toEqual({});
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
    expect(computeBudgetFigures(budget, 70, "2026-03", 0).availableAmount).toBe(
      30,
    );
  });

  it("measures a budget with no cap against its monthly amount (#1082)", () => {
    // It holds $90, past the $60 a capped budget fills at; April's $60 of
    // its $80 a month is collected.
    const groceries = { ...budget, monthlyAmount: 80, targetAmount: undefined };
    expect(
      computeBudgetFigures(groceries, 70, "2026-03", 0).fundedPercent,
    ).toBe(75);
  });

  describe("carriedOverLeftAmount (#1156)", () => {
    // $100 for March, $60 for April, and $130 more carried over from earlier
    // months: $290 in all.
    const carrying = { ...budget, fundedAmount: 290, targetAmount: 150 };

    it("is what it can spend beyond this month's allowance", () => {
      expect(
        computeBudgetFigures(carrying, 0, "2026-03", 0).carriedOverLeftAmount,
      ).toBe(130);
    });

    it("stays whole while spending takes this month's allowance", () => {
      expect(
        computeBudgetFigures(carrying, 70, "2026-03", 70).carriedOverLeftAmount,
      ).toBe(130);
    });

    it("shrinks once spending passes this month's allowance", () => {
      // $120 spent this month: $100 of March's, then $20 carried over.
      expect(
        computeBudgetFigures(carrying, 120, "2026-03", 120)
          .carriedOverLeftAmount,
      ).toBe(110);
    });

    it("is nothing once it has spent all it can", () => {
      expect(
        computeBudgetFigures(carrying, 300, "2026-03", 300)
          .carriedOverLeftAmount,
      ).toBe(0);
    });
  });

  describe("carriedInAmount (#1451)", () => {
    // $100 for March, $60 for April, and $130 from earlier months.
    const carrying = { ...budget, fundedAmount: 290, targetAmount: 150 };

    it.each([
      ["nothing", 0],
      ["part of this month's allowance", 70],
      ["some of what it carried over", 120],
      ["more than it has", 300],
    ])("is unchanged by spending %s", (_, spent) => {
      expect(
        computeBudgetFigures(carrying, spent, "2026-03", spent).carriedInAmount,
      ).toBe(130);
    });

    it("is nothing when it only has this month's allowance", () => {
      expect(
        computeBudgetFigures(budget, 120, "2026-03", 120).carriedInAmount,
      ).toBe(0);
    });

    it("is nothing when it started the month behind", () => {
      // $30 more than all it had was spent before March.
      const behind = { ...budget, fundedAmount: 160 };
      expect(
        computeBudgetFigures(behind, 50, "2026-03", 20).carriedInAmount,
      ).toBe(0);
    });
  });

  it("shows what it collected for next month as collecting", () => {
    expect(
      computeBudgetFigures(budget, 70, "2026-03", 0).collectingAmount,
    ).toBe(60);
  });

  it("makes last month's collection available once the month turns", () => {
    expect(computeBudgetFigures(budget, 70, "2026-04", 0).availableAmount).toBe(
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
    expect(computeBudgetFigures(ahead, 70, "2026-03", 0)).toMatchObject({
      availableAmount: 30,
      collectingAmount: 60,
      keptAmount: 25,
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
    expect(computeBudgetFigures(caughtUp, 0, "2026-03", 0)).toMatchObject({
      availableAmount: 60,
      collectingAmount: 60,
    });
  });

  it("goes below zero when it spends more than is available", () => {
    expect(computeBudgetFigures(budget, 130, "2026-03", 0)).toMatchObject({
      availableAmount: -30,
      spentAheadAmount: 30,
    });
  });

  it("starts next month with its collection less what it spent ahead", () => {
    // $60 collected for April, $30 of it spent ahead.
    expect(
      computeBudgetFigures(budget, 130, "2026-03", 0).nextMonthAmount,
    ).toBe(30);
  });

  it("starts next month with its whole collection when nothing is ahead", () => {
    expect(computeBudgetFigures(budget, 70, "2026-03", 0).nextMonthAmount).toBe(
      60,
    );
  });

  describe("fundedPercent", () => {
    it("measures this month's collection against its monthly amount", () => {
      const monthly = { ...budget, monthlyAmount: 80 };
      expect(
        computeBudgetFigures(monthly, 70, "2026-03", 0).fundedPercent,
      ).toBe(75);
    });

    it("is full once it has collected its monthly amount", () => {
      // $60 collected for next month, of $60 a month, though $40 below its cap.
      const monthly = { ...budget, monthlyAmount: 60 };
      expect(computeBudgetFigures(monthly, 0, "2026-03", 0).fundedPercent).toBe(
        100,
      );
    });

    it("is unchanged by spending within what is available", () => {
      const monthly = { ...budget, monthlyAmount: 60 };
      expect(
        computeBudgetFigures(monthly, 70, "2026-03", 0).spentAheadPercent,
      ).toBe(0);
    });

    it("marks the part of next month that spending ahead takes", () => {
      // $130 spent of $100 available: $30 of March's $60 is taken.
      const monthly = { ...budget, monthlyAmount: 60 };
      expect(computeBudgetFigures(monthly, 130, "2026-03", 0)).toMatchObject({
        fundedPercent: 100,
        spentAheadPercent: 50,
      });
    });

    it("marks no more than it collected", () => {
      // $200 spent of $100 available: all $60 collected is taken.
      const monthly = { ...budget, monthlyAmount: 60 };
      expect(
        computeBudgetFigures(monthly, 200, "2026-03", 0).spentAheadPercent,
      ).toBe(100);
    });

    it("measures what it holds against its cap with no monthly amount", () => {
      expect(computeBudgetFigures(budget, 70, "2026-03", 0).fundedPercent).toBe(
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

describe("budgetAvailableAmounts", () => {
  it("gives each budget what it can spend this month, less what it spent", () => {
    expect(
      budgetAvailableAmounts(
        [
          {
            collected: [{ amount: 400, month: "2026-03" }],
            fundedAmount: 400,
            id: "food",
            monthlyAmount: 400,
            targetAmount: 400,
          },
        ],
        [{ type: expense, amount: 550, date: "2026-03-02", goalId: "food" }],
        "2026-03",
      ),
    ).toEqual({ food: -150 });
  });
});

describe("computeBudgetFigures — a Budget with a cadence (#1307)", () => {
  const weekly = {
    collected: [
      { amount: 434.82, month: "2027-03" },
      { amount: 217.41, month: "2027-04" },
    ],
    fundedAmount: 900,
    period: {
      availableAmount: 64,
      carriedInAmount: 44,
      carriedOverLeftAmount: 44,
      end: "2027-03-14",
      nextMonthTarget: 434.82,
      start: "2027-03-08",
    },
  };

  it("shows what its current period has left", () => {
    expect(computeBudgetFigures(weekly, 300, "2027-03", 300)).toMatchObject({
      availableAmount: 64,
      carriedInAmount: 44,
      carriedOverLeftAmount: 44,
      collectingAmount: 217.41,
      fundedPercent: 50,
    });
  });

  it("never takes spending ahead from next month", () => {
    const period = { ...weekly.period, availableAmount: -50 };
    expect(
      computeBudgetFigures({ ...weekly, period }, 300, "2027-03", 300),
    ).toMatchObject({
      nextMonthAmount: 217.41,
      spentAheadAmount: 50,
      spentAheadPercent: 0,
    });
  });
});
