import { describe, expect, it } from "vitest";

import { computeBudgetFigures } from "@/lib/budgets/budget-figures";
import { budgetOpeningCost } from "@/lib/budgets/budget-opening";
import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { SavingsGoalSettings } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

const CREATED = "2027-01-04";
const WEEKLY = weeksCadence(1, CREATED, CREATED);
const TWO_WEEKS = weeksCadence(2, CREATED, CREATED);
const TWICE_MONTHLY = twiceMonthlyCadence(1, 15, CREATED);

interface Scenario {
  /** The amount from each day it changed on; $100 before the first. */
  amounts?: readonly [CalendarDay, number][];
  /** How it repeats; monthly with none. */
  cadence?: Cadence;
  cap?: number;
  spending?: readonly [CalendarDay, number][];
}

/** What a $100 Budget with plenty of deposits shows on `day`. */
function figuresOn(
  day: CalendarDay,
  { amounts = [], cadence, cap, spending = [] }: Scenario,
) {
  const settings = (amount: number): SavingsGoalSettings => ({
    priority: 1,
    ...(cadence === undefined
      ? { monthlyAmount: amount }
      : { cadence, periodAmount: amount }),
    ...(cap === undefined ? {} : { targetAmount: cap }),
  });
  const amountBefore = (index: number) => amounts[index - 1]?.[1] ?? 100;
  const now = settings(amountBefore(amounts.length));
  const budget = makeGoal({
    createdAt: CREATED,
    id: "groceries",
    openingAmount:
      cadence === undefined
        ? 100
        : budgetOpeningCost({ cadence, periodAmount: 100 }, CREATED),
    priorSettings: Object.fromEntries(
      amounts.map(([on], index) => [on, settings(amountBefore(index))]),
    ),
    refills: true,
    ...now,
  });
  if (cap === undefined) delete budget.targetAmount;
  const month = calendarDayMonth(day);
  const { collected, funded, periods } = computeLedgerGoalFunding(
    [budget],
    [
      makeDeposit(CREATED, 50_000),
      makeDeposit("2027-02-01", 5000),
      makeDeposit("2027-03-01", 5000),
      makeDeposit("2027-04-01", 5000),
      ...spending.map(([on, amount]) =>
        makeGoalPurchase("groceries", on, amount),
      ),
    ].filter((tx) => tx.date <= day),
    undefined,
    month,
    day,
  );
  const spent = spending.reduce((sum, [, amount]) => sum + amount, 0);
  const fundedAmount = funded["groceries"] ?? NaN;
  const figures = computeBudgetFigures(
    {
      collected: collected["groceries"],
      fundedAmount,
      monthlyAmount: now.monthlyAmount,
      period: periods["groceries"],
      targetAmount: cap,
    },
    spent,
    month,
    spent,
  );
  return {
    held: Math.round((fundedAmount - spent) * 100) / 100,
    kept: figures.keptAmount,
    left: figures.availableAmount,
    nextMonthTarget: periods["groceries"]?.nextMonthTarget,
  };
}

const LOWERED: [CalendarDay, number][] = [["2027-01-12", 60]];
const LOWERED_AND_RAISED: [CalendarDay, number][] = [
  ...LOWERED,
  ["2027-01-13", 100],
];

describe("computeLedgerGoalFunding — an amount lowered and raised back (#1376)", () => {
  it.each<[string, Cadence, number | undefined, number, number]>([
    ["a weekly Budget with no cap", WEEKLY, undefined, 200, 916.98],
    ["a weekly one with a $500 cap", WEEKLY, 500, 200, 916.98],
    ["a weekly one with a $50 cap", WEEKLY, 50, 150, 866.98],
    ["a weekly one with a $0 cap", WEEKLY, 0, 100, 816.98],
    ["an every-2-weeks one with a $50 cap", TWO_WEEKS, 50, 100, 508.49],
    ["a twice-a-month one with no cap", TWICE_MONTHLY, undefined, 100, 400],
  ])("leaves %s what an untouched one has", (_, cadence, cap, left, held) => {
    expect(
      figuresOn("2027-01-13", { amounts: LOWERED_AND_RAISED, cadence, cap }),
    ).toMatchObject({ held, left });
    expect(figuresOn("2027-01-13", { cadence, cap })).toMatchObject({
      held,
      left,
    });
  });

  it("collects what an untouched one does from then on", () => {
    expect(
      figuresOn("2027-04-30", { amounts: LOWERED_AND_RAISED, cadence: WEEKLY }),
    ).toEqual(figuresOn("2027-04-30", { cadence: WEEKLY }));
  });

  it("leaves the same after money was spent this week", () => {
    const spending: [CalendarDay, number][] = [["2027-01-11", 130]];
    expect(
      figuresOn("2027-01-13", {
        amounts: LOWERED_AND_RAISED,
        cadence: WEEKLY,
        spending,
      }),
    ).toEqual(figuresOn("2027-01-13", { cadence: WEEKLY, spending }));
  });

  it("changes nothing on a monthly Budget", () => {
    expect(figuresOn("2027-01-13", { amounts: LOWERED_AND_RAISED })).toEqual(
      figuresOn("2027-01-13", {}),
    );
  });
});

describe("computeLedgerGoalFunding — what a lower amount frees (#1376)", () => {
  it.each([undefined, 500])(
    "lowers what is left by the difference, with a cap of %s",
    (cap) => {
      expect(
        figuresOn("2027-01-12", { amounts: LOWERED, cadence: WEEKLY, cap }),
      ).toMatchObject({ held: 916.98, left: 160 });
    },
  );

  it("keeps the rest for later periods", () => {
    const before = figuresOn("2027-01-12", { cadence: WEEKLY });
    const after = figuresOn("2027-01-12", {
      amounts: LOWERED,
      cadence: WEEKLY,
    });
    expect(after.kept).toBeCloseTo(before.kept + 40, 2);
  });

  it("takes this week's spending off the lower amount", () => {
    expect(
      figuresOn("2027-01-12", {
        amounts: LOWERED,
        cadence: WEEKLY,
        spending: [["2027-01-11", 130]],
      }).left,
    ).toBe(30);
  });

  it("only adds the next week's amount when a month begins", () => {
    // February was collected at $100 a week before the amount was lowered.
    const { left } = figuresOn("2027-01-31", {
      amounts: LOWERED,
      cadence: WEEKLY,
    });
    expect(
      figuresOn("2027-02-01", { amounts: LOWERED, cadence: WEEKLY }).left,
    ).toBe(left + 60);
  });

  it("collects nothing more until it has used all it freed", () => {
    const amounts: [CalendarDay, number][] = [["2027-01-12", 10]];
    const february = figuresOn("2027-02-28", { amounts, cadence: WEEKLY });
    expect(february).toMatchObject({ held: 916.98, nextMonthTarget: 0 });
    const april = figuresOn("2027-04-30", { amounts, cadence: WEEKLY });
    expect(april).toMatchObject({ held: 916.98, left: 260 });
  });
});
