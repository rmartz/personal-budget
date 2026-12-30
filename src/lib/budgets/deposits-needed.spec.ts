import { describe, expect, it } from "vitest";

import { depositsNeeded } from "@/lib/budgets/deposits-needed";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  splitBudgets,
} from "@/lib/firebase/schema/savings-goals";
import { withGoalFunding } from "@/lib/funded-savings-goals";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

function makeBudget(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  const budget = makeGoal({
    createdAt: "2026-12-01",
    id: "groceries",
    refills: true,
    ...overrides,
  });
  if (overrides.targetAmount === undefined) delete budget.targetAmount;
  return budget;
}

/** Rent: $1,000 due on the 20th of every month. */
function makeRent(overrides: Partial<BudgetLedgerSavingsGoal> = {}) {
  return makeBudget({
    bill: { nextDueOn: "2026-12-20" },
    cadence: { anchorOn: "2026-12-20", every: 1, unit: "month" },
    id: "rent",
    periodAmount: 1000,
    ...overrides,
  });
}

/** Car Insurance: $1,200 due every January 20. */
function makeInsurance(openingAmount: number) {
  return makeRent({
    cadence: { anchorOn: "2027-01-20", every: 12, unit: "month" },
    id: "insurance",
    openingAmount,
    periodAmount: 1200,
  });
}

const payRent = (date: string) =>
  makeExpense(date, 1000, { billDueOn: date, goalId: "rent" });

/** What the records need on `today`: [this month, next month]. */
function needOn(
  today: string,
  records: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[] = [],
) {
  const { budgets } = splitBudgets(
    withGoalFunding(records, transactions, today),
  );
  const needed = depositsNeeded(budgets, today.slice(0, 7));
  const amounts = (kind: "bills" | "budgets") =>
    needed[kind] && [
      needed[kind].thisMonth.amount,
      needed[kind].nextMonth.amount,
    ];
  return { bills: amounts("bills"), budgets: amounts("budgets") };
}

describe("depositsNeeded (#1354)", () => {
  it("names the month and the next, across a year's end", () => {
    const { budgets } = splitBudgets(
      withGoalFunding([makeRent()], [], "2026-12-10"),
    );
    expect(depositsNeeded(budgets, "2026-12").bills).toEqual({
      nextMonth: { amount: 1000, month: "2027-01" },
      thisMonth: { amount: 1000, month: "2026-12" },
    });
  });

  describe("a Bill", () => {
    it("adds only what earlier months left to set aside", () => {
      const opening = makeDeposit("2026-11-30", 1100);
      expect(
        needOn("2027-01-05", [makeInsurance(1100)], [opening]).bills,
      ).toEqual([100, 100]);
    });

    it("adds nothing in a month earlier ones covered", () => {
      const opening = makeDeposit("2026-11-30", 1200);
      expect(
        needOn("2027-01-05", [makeInsurance(1200)], [opening]).bills,
      ).toEqual([0, 100]);
    });

    it("adds what it still owes from last month", () => {
      expect(
        needOn("2027-01-05", [makeRent()], [payRent("2026-12-20")]).bills,
      ).toEqual([2000, 1000]);
    });

    it("adds nothing for a due day before it was added", () => {
      expect(
        needOn("2026-12-28", [makeRent({ createdAt: "2026-12-22" })]).bills,
      ).toEqual([0, 1000]);
    });
  });

  describe("as deposits arrive", () => {
    it("keeps this month's figure, whatever its deposits collect", () => {
      const partly = [makeDeposit("2026-12-05", 400)];
      expect(needOn("2026-12-10", [makeRent()], partly).bills).toEqual([
        1000, 1000,
      ]);
    });

    it("lowers next month's by what they collect ahead, never below $0", () => {
      expect(
        needOn("2026-12-10", [makeRent()], [makeDeposit("2026-12-05", 1700)])
          .bills,
      ).toEqual([1000, 300]);
      expect(
        needOn("2026-12-10", [makeRent()], [makeDeposit("2026-12-05", 5000)])
          .bills,
      ).toEqual([1000, 0]);
    });

    it("follows a deposit that is later edited or deleted", () => {
      const edited = [makeDeposit("2026-12-05", 1200), payRent("2026-12-20")];
      expect(needOn("2027-01-05", [makeRent()], edited).bills).toEqual([
        800, 1000,
      ]);
      const deleted = [makeDeposit("2026-12-05", 1000), payRent("2026-12-20")];
      expect(needOn("2027-01-05", [makeRent()], deleted).bills).toEqual([
        1000, 1000,
      ]);
    });
  });

  it.each([
    ["all of it", 2000, 0],
    ["part of it", 1700, 300],
    ["none of it", 1000, 1000],
  ])(
    "carries next month's figure over the month's turn with %s collected",
    (_, deposit, january) => {
      const transactions = [
        makeDeposit("2026-12-05", deposit),
        payRent("2026-12-20"),
      ];
      const december = needOn("2026-12-31", [makeRent()], transactions);
      const onTheFirst = needOn("2027-01-01", [makeRent()], transactions);
      expect(december.bills?.[1]).toBe(january);
      expect(onTheFirst.bills?.[0]).toBe(january);
      const later = [...transactions, makeDeposit("2027-01-15", 5000)];
      expect(needOn("2027-01-16", [makeRent()], later).bills?.[0]).toBe(
        january,
      );
    },
  );

  describe("a Budget", () => {
    it("adds its monthly amount, less what was collected ahead", () => {
      const deposits = [makeDeposit("2026-12-05", 500)];
      const budget = makeBudget({ monthlyAmount: 400, targetAmount: 800 });
      expect(needOn("2026-12-10", [budget], deposits).budgets).toEqual([
        400, 300,
      ]);
      expect(needOn("2027-01-05", [budget], deposits).budgets).toEqual([
        300, 400,
      ]);
    });

    it("adds the smoothed amount of one with a cadence", () => {
      const budget = makeBudget({
        cadence: { anchorOn: "2026-12-01", every: 3, unit: "month" },
        createdAt: "2026-12-01",
        periodAmount: 300,
      });
      const [thisMonth] = needOn("2027-01-05", [budget]).budgets ?? [];
      const funding = withGoalFunding(
        [budget],
        [makeDeposit("2027-01-05", 5000)],
        "2027-01-05",
      );
      expect(thisMonth).toBeGreaterThan(0);
      expect(
        funding[0]?.collected?.find(({ month }) => month === "2027-01")?.amount,
      ).toBe(thisMonth);
    });

    it("adds no more than its monthly amount while below zero", () => {
      const budget = makeBudget({ monthlyAmount: 400, targetAmount: 800 });
      const overspent = [
        makeExpense("2026-12-10", 250, { goalId: "groceries" }),
      ];
      expect(needOn("2027-01-05", [budget], overspent).budgets).toEqual([
        400, 400,
      ]);
    });

    it("is left out without a monthly amount or a cadence", () => {
      const budget = makeBudget({ targetAmount: 800 });
      expect(needOn("2026-12-10", [budget]).budgets).toBeUndefined();
    });
  });

  it("keeps Bills and Budgets apart, and leaves Goals out", () => {
    const records = [
      makeRent(),
      makeBudget({ monthlyAmount: 400, targetAmount: 800 }),
      makeGoal({ id: "trip" }),
    ];
    expect(needOn("2026-12-10", records)).toEqual({
      bills: [1000, 1000],
      budgets: [400, 400],
    });
  });

  it("leaves out closed and deleted records", () => {
    expect(
      needOn("2026-12-10", [
        makeRent({ closedAt: "2026-12-05" }),
        makeRent({
          closedAt: "2026-12-05",
          deletedAt: "2026-12-05",
          id: "old",
        }),
      ]).bills,
    ).toBeUndefined();
  });
});
