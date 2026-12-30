import { describe, expect, it } from "vitest";

import { billRowFactsById } from "@/lib/bills/bill-row";
import { monthlyTargets } from "@/lib/budgets/monthly-targets";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  splitBudgets,
} from "@/lib/firebase/schema/savings-goals";
import { isGoalOpen } from "@/lib/firebase/schema/savings-goals";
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

/** The open records' targets on `today`: [this month, next month]. */
function targetsOn(
  today: string,
  records: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[] = [],
) {
  const { budgets } = splitBudgets(
    withGoalFunding(records, transactions, today),
  );
  const open = budgets.filter(isGoalOpen);
  const targets = monthlyTargets(
    open,
    billRowFactsById(open, {}, transactions, today),
    today.slice(0, 7),
  );
  const amounts = (kind: "bills" | "budgets") =>
    targets[kind] && [
      targets[kind].thisMonth.amount,
      targets[kind].nextMonth.amount,
    ];
  return { bills: amounts("bills"), budgets: amounts("budgets") };
}

describe("monthlyTargets (#1354)", () => {
  it("names the month and the next, across a year's end", () => {
    const budget = {
      ...makeBudget({ monthlyAmount: 400 }),
      fundedAmount: 0,
      owedAmount: 0,
      refills: true as const,
    };
    expect(monthlyTargets([budget], new Map(), "2026-12").budgets).toEqual({
      nextMonth: { amount: 400, month: "2027-01" },
      thisMonth: { amount: 400, month: "2026-12" },
    });
  });

  describe("a Bill", () => {
    it("adds only what earlier months left to set aside", () => {
      const opening = makeDeposit("2026-11-30", 1100);
      expect(
        targetsOn("2027-01-05", [makeInsurance(1100)], [opening]).bills,
      ).toEqual([100, 100]);
    });

    it("adds what it still owes from last month", () => {
      expect(
        targetsOn("2027-01-05", [makeRent()], [payRent("2026-12-20")]).bills,
      ).toEqual([2000, 1000]);
    });

    it("adds nothing for a due day before it was added", () => {
      expect(
        targetsOn("2026-12-28", [makeRent({ createdAt: "2026-12-22" })]).bills,
      ).toEqual([0, 1000]);
    });

    it.each([400, 1000, 1700, 5000])(
      "keeps its targets as a $%d deposit arrives",
      (amount) => {
        expect(
          targetsOn(
            "2026-12-10",
            [makeRent()],
            [makeDeposit("2026-12-05", amount)],
          ).bills,
        ).toEqual([1000, 1000]);
      },
    );

    it("matches what the ledger collects for each month", () => {
      const insurance = makeInsurance(900);
      const opening = makeDeposit("2026-11-30", 900);
      const [funded] = withGoalFunding(
        [insurance],
        [opening, makeDeposit("2026-12-05", 5000)],
        "2026-12-10",
      );
      expect(targetsOn("2026-12-10", [insurance], [opening]).bills).toEqual(
        funded?.collected?.map(({ amount }) => amount),
      );
    });
  });

  it.each([
    ["all of January", 2000],
    ["part of January", 1700],
    ["none of January", 1000],
  ])(
    "keeps January's target when the month turns with %s collected",
    (_, deposit) => {
      const transactions = [
        makeDeposit("2026-12-05", deposit),
        payRent("2026-12-20"),
      ];
      expect(
        targetsOn("2026-12-31", [makeRent()], transactions).bills?.[1],
      ).toBe(1000);
      expect(
        targetsOn("2027-01-01", [makeRent()], transactions).bills?.[0],
      ).toBe(1000);
    },
  );

  it("makes up in the next month what a Bill's month ended short", () => {
    const transactions = [
      makeDeposit("2026-12-05", 700),
      payRent("2026-12-20"),
    ];
    expect(targetsOn("2027-01-01", [makeRent()], transactions).bills).toEqual([
      1300, 1000,
    ]);
  });

  describe("a Budget", () => {
    const groceries = makeBudget({ monthlyAmount: 400, targetAmount: 800 });

    it("adds its monthly amount once met, collected ahead and at its cap", () => {
      const deposits = [
        makeDeposit("2026-10-05", 5000),
        makeDeposit("2026-11-05", 5000),
        makeDeposit("2026-12-05", 5000),
      ];
      const old = { ...groceries, createdAt: "2026-10-01" };
      expect(targetsOn("2026-12-10", [old], deposits).budgets).toEqual([
        400, 400,
      ]);
    });

    it("adds its monthly amount while below zero", () => {
      const overspent = [
        makeExpense("2026-12-10", 250, { goalId: "groceries" }),
      ];
      expect(targetsOn("2027-01-05", [groceries], overspent).budgets).toEqual([
        400, 400,
      ]);
    });

    it("adds the steady amount of one with a cadence", () => {
      const weekly = makeBudget({
        cadence: { anchorOn: "2026-12-07", every: 1, unit: "week" },
        periodAmount: 100,
      });
      expect(targetsOn("2026-12-10", [weekly]).budgets).toEqual([
        434.82, 434.82,
      ]);
    });

    it("is left out without a monthly amount or a cadence", () => {
      const uncapped = makeBudget({ targetAmount: 800 });
      expect(targetsOn("2026-12-10", [uncapped]).budgets).toBeUndefined();
    });
  });

  it("keeps Bills and Budgets apart, and leaves Goals out", () => {
    const records = [
      makeRent(),
      makeBudget({ monthlyAmount: 400, targetAmount: 800 }),
      makeGoal({ id: "trip" }),
    ];
    expect(targetsOn("2026-12-10", records)).toEqual({
      bills: [1000, 1000],
      budgets: [400, 400],
    });
  });
});
