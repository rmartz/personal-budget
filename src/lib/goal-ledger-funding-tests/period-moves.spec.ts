import { describe, expect, it } from "vitest";

import { budgetOpeningCost } from "@/lib/budgets/budget-opening";
import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { SavingsGoalSettings } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

const CREATED = "2027-01-04";

/**
 * A $100 Budget with no cap and nothing spent, replayed through `through`. It
 * repeats on `usual`, moved to `other` and back on alternate `moveDays`.
 */
function replayMoved(
  usual: Cadence,
  other: Cadence,
  moveDays: readonly CalendarDay[],
  through: CalendarDay,
) {
  const at = (cadence: Cadence): SavingsGoalSettings => ({
    cadence,
    periodAmount: 100,
    priority: 1,
  });
  const budget = makeGoal({
    createdAt: CREATED,
    id: "groceries",
    openingAmount: budgetOpeningCost(
      { cadence: usual, periodAmount: 100 },
      CREATED,
    ),
    priorSettings: Object.fromEntries(
      moveDays.map((day, index) => [day, at(index % 2 === 0 ? usual : other)]),
    ),
    refills: true,
    ...at(moveDays.length % 2 === 0 ? usual : other),
  });
  delete budget.targetAmount;
  const { funded, periods } = computeLedgerGoalFunding(
    [budget],
    [
      makeDeposit(CREATED, 50_000),
      ...moveDays.map((day) => makeDeposit(day, 1000)),
      makeDeposit("2027-02-01", 5000),
      makeDeposit("2027-03-01", 5000),
    ].filter((tx) => tx.date <= through),
    undefined,
    calendarDayMonth(through),
    through,
  );
  return { funded: funded["groceries"], left: periods["groceries"] };
}

const CASES: [string, Cadence, Cadence][] = [
  [
    "twice a month",
    twiceMonthlyCadence(1, 15, CREATED),
    twiceMonthlyCadence(3, 20, CREATED),
  ],
  [
    "weekly",
    weeksCadence(1, "2027-01-04", CREATED),
    weeksCadence(1, "2027-01-01", CREATED),
  ],
  [
    "every 2 weeks",
    weeksCadence(2, "2027-01-04", CREATED),
    weeksCadence(2, "2027-01-01", CREATED),
  ],
];
const THERE_AND_BACK = ["2027-01-20", "2027-01-21"];
const TWICE = [...THERE_AND_BACK, "2027-01-22", "2027-01-23"];

describe("computeLedgerGoalFunding — days moved and moved back (#1307)", () => {
  it.each(CASES)("leaves a %s Budget what it had", (_, usual, other) => {
    expect(
      replayMoved(usual, other, THERE_AND_BACK, "2027-01-23").left,
    ).toMatchObject({
      availableAmount: replayMoved(usual, other, [], "2027-01-23").left
        ?.availableAmount,
    });
  });

  it.each(CASES)(
    "adds nothing the second time to a %s one",
    (_, usual, other) => {
      expect(replayMoved(usual, other, TWICE, "2027-01-23").funded).toBe(
        replayMoved(usual, other, THERE_AND_BACK, "2027-01-23").funded,
      );
    },
  );

  it.each(CASES)("collects less later for a %s one", (_, usual, other) => {
    expect(replayMoved(usual, other, TWICE, "2027-03-31").funded).toBeCloseTo(
      replayMoved(usual, other, [], "2027-03-31").funded ?? NaN,
      2,
    );
  });
});
