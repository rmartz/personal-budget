import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence } from "@/lib/budgets/budget-repeat";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

const MONDAYS: Cadence = { anchorOn: "2027-01-04", every: 1, unit: "week" };
const WEEKLY = { cadence: MONDAYS, periodAmount: 100 };

/** What a weekly Budget, changed on `changedOn`, has left that day. */
function leftOn(
  changedOn: CalendarDay,
  settings: Partial<BudgetLedgerSavingsGoal>,
  spending: readonly [CalendarDay, number][],
  cap?: number,
) {
  const { targetAmount, ...budget } = makeGoal({
    createdAt: "2027-01-04",
    id: "groceries",
    openingAmount: 482.16,
    refills: true,
    ...WEEKLY,
    ...settings,
    priorSettings: {
      [changedOn]: {
        priority: 1,
        ...WEEKLY,
        ...(cap === undefined ? {} : { targetAmount: cap }),
      },
    },
    targetAmount: cap,
  });
  const { periods } = computeLedgerGoalFunding(
    [
      targetAmount === undefined ? budget : { ...budget, targetAmount },
      makeGoal({ id: "trip", priority: 2, targetAmount: 50_000 }),
    ],
    [
      makeDeposit("2027-01-01", 5000),
      ...spending.map(([day, amount]) =>
        makeGoalPurchase("groceries", day, amount),
      ),
      makeDeposit(changedOn, 1000),
    ],
    undefined,
    calendarDayMonth(changedOn),
    changedOn,
  );
  return periods["groceries"];
}

describe("computeLedgerGoalFunding — an amount changed the day a week starts (#1307)", () => {
  const raised = { periodAmount: 120 };
  const lastWeek: [CalendarDay, number][] = [["2027-01-05", 90]];

  it("keeps the whole new amount with a $0 cap", () => {
    expect(leftOn("2027-01-11", raised, lastWeek, 0)).toMatchObject({
      availableAmount: 120,
      carriedOverAmount: 0,
    });
  });

  it("carries over only what last week left, under the cap", () => {
    expect(leftOn("2027-01-11", raised, lastWeek, 50)).toMatchObject({
      availableAmount: 130,
      carriedOverAmount: 10,
    });
  });

  it("carries over only what last week left with no cap", () => {
    expect(leftOn("2027-01-11", raised, lastWeek)).toMatchObject({
      availableAmount: 130,
      carriedOverAmount: 10,
    });
  });
});

describe("computeLedgerGoalFunding — weeks moved to start on another day (#1307)", () => {
  const spending: [CalendarDay, number][] = [
    ["2027-01-05", 90],
    ["2027-01-12", 90],
  ];
  const startingOn = (anchorOn: CalendarDay) => ({
    cadence: { anchorOn, every: 1, unit: "week" } as const,
  });

  it("counts what was spent since the week's new start", () => {
    // From Sunday the 10th, so Tuesday the 12th's $90 is this week's.
    expect(
      leftOn("2027-01-14", startingOn("2027-01-10"), spending)?.availableAmount,
    ).toBe(10);
  });

  it("starts afresh when nothing was spent since the week's new start", () => {
    // From Wednesday the 13th, after both.
    expect(
      leftOn("2027-01-14", startingOn("2027-01-13"), spending)?.availableAmount,
    ).toBe(100);
  });

  it("starts afresh when it repeats another way", () => {
    expect(
      leftOn(
        "2027-01-14",
        { cadence: twiceMonthlyCadence(1, 15, "2027-01-14") },
        spending,
      )?.availableAmount,
    ).toBe(100);
  });
});
