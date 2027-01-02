import { describe, expect, it } from "vitest";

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
import {
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";
import type { Cadence } from "@/lib/schedule";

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
      // It may collect a few dollars of its buffer sooner, never to spend.
      expect(replayMoved(usual, other, TWICE, "2027-01-23").left).toMatchObject(
        {
          availableAmount: replayMoved(
            usual,
            other,
            THERE_AND_BACK,
            "2027-01-23",
          ).left?.availableAmount,
        },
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

describe("computeLedgerGoalFunding — moved back after spending ahead (#1376)", () => {
  const MONDAYS = weeksCadence(1, CREATED, CREATED);
  const weekly = (cadence: Cadence) => ({ amount: 100, cadence });

  it("keeps the week that the first move started early", () => {
    const usual: Scenario = {
      first: weekly(MONDAYS),
      spending: [["2027-01-12", 150]],
    };
    const { held, left } = figuresOn("2027-01-15", {
      ...usual,
      changes: [
        ["2027-01-14", weekly(weeksCadence(1, "2027-01-13", "2027-01-14"))],
        ["2027-01-15", weekly(MONDAYS)],
      ],
    });
    // Never moved, it has $50 left of the same $332.16.
    expect(figuresOn("2027-01-15", usual)).toMatchObject({ held, left: 50 });
    expect(left).toBe(100);
  });

  it("keeps it after ordinary spending too", () => {
    const usual: Scenario = {
      first: weekly(MONDAYS),
      spending: [
        ["2027-01-05", 100],
        ["2027-01-12", 80],
      ],
    };
    const { held, left } = figuresOn("2027-01-14", {
      ...usual,
      changes: [
        ["2027-01-13", weekly(weeksCadence(1, "2027-01-13", "2027-01-13"))],
        ["2027-01-14", weekly(MONDAYS)],
      ],
    });
    expect(figuresOn("2027-01-14", usual)).toMatchObject({ held, left: 20 });
    expect(left).toBe(100);
  });

  it("takes a month's buffer only once, however often it moves", () => {
    const fridays = (on: CalendarDay) =>
      weekly(weeksCadence(1, "2027-01-15", on));
    const { left } = figuresOn("2027-01-29", {
      changes: [
        ["2027-01-19", fridays("2027-01-19")],
        ["2027-01-20", weekly(MONDAYS)],
        ["2027-01-21", fridays("2027-01-21")],
        ["2027-01-22", weekly(MONDAYS)],
      ],
      deposits: [["2027-01-05", 1000]],
      first: weekly(MONDAYS),
    });
    // Four weeks and the $82.16 kept for a month with five.
    expect(left).toBe(482.16);
  });
});

describe("computeLedgerGoalFunding — a deposit after a move (#1376)", () => {
  const weekly = (start: CalendarDay, on: CalendarDay) => ({
    amount: 100,
    cadence: weeksCadence(1, start, on),
  });

  it.each<[string, CalendarDay]>([
    ["before", "2027-01-06"],
    ["after", "2027-01-08"],
  ])("fills the period it began, as one just %s it does", (_, paidOn) => {
    const { held, left } = figuresOn("2027-01-08", {
      changes: [["2027-01-07", weekly("2027-01-07", "2027-01-07")]],
      deposits: [[paidOn, 1000]],
      first: weekly(CREATED, CREATED),
      opensWith: 150,
      spending: [["2027-01-05", 50]],
    });
    expect({ held, left }).toEqual({ held: 600, left: 100 });
  });

  it.each<[string, CalendarDay]>([
    ["before", "2027-01-13"],
    ["after", "2027-01-15"],
  ])("adds only the $70 its week was short, just %s the move", (_, paidOn) => {
    // $100 carried over and $30 of its own, less $80.
    const { left } = figuresOn("2027-01-15", {
      changes: [["2027-01-14", weekly("2027-01-14", "2027-01-14")]],
      deposits: [[paidOn, 2000]],
      first: weekly(CREATED, CREATED),
      opensWith: 130,
      spending: [["2027-01-12", 80]],
    });
    expect(left).toBe(120);
  });

  // A move ends the week of the 11th, so only a deposit before it fills that.
  it.each<[string, CalendarDay, number]>([
    ["fills the week it ends, before it", "2027-01-13", 0],
    ["leaves the ended week short, on the same day", "2027-01-14", -100],
    ["leaves the ended week short, after it", "2027-01-15", -100],
  ])("%s", (_, paidOn, expected) => {
    const { left } = figuresOn("2027-01-15", {
      changes: [["2027-01-14", weekly("2027-01-14", "2027-01-14")]],
      deposits: [[paidOn, 2000]],
      first: weekly(CREATED, CREATED),
      opensWith: 100,
      spending: [["2027-01-05", 300]],
    });
    expect(left).toBe(expected);
  });
});

describe("computeLedgerGoalFunding — what moving its days leaves to spend (#1307)", () => {
  /** What a Budget with one or more changes has left on `through`. */
  function leftOn(
    settings: readonly [CalendarDay, Cadence, number][],
    through: CalendarDay,
    cap?: number,
    spending: readonly [CalendarDay, number][] = [],
  ) {
    const at = ([, cadence, periodAmount]: (typeof settings)[number]) => ({
      cadence,
      periodAmount,
      priority: 1,
      ...(cap === undefined ? {} : { targetAmount: cap }),
    });
    const [first] = settings;
    const last = settings.at(-1);
    if (first === undefined || last === undefined) return undefined;
    const budget = makeGoal({
      createdAt: first[0],
      id: "groceries",
      openingAmount: budgetOpeningCost(
        { cadence: first[1], periodAmount: first[2] },
        first[0],
      ),
      priorSettings: Object.fromEntries(
        settings.slice(1).flatMap(([day], index) => {
          const before = settings[index];
          return before === undefined ? [] : [[day, at(before)]];
        }),
      ),
      refills: true,
      ...at(last),
    });
    if (cap === undefined) delete budget.targetAmount;
    return computeLedgerGoalFunding(
      [budget],
      [
        makeDeposit(first[0], 50_000),
        ...spending.map(([day, amount]) =>
          makeGoalPurchase("groceries", day, amount),
        ),
      ],
      undefined,
      calendarDayMonth(through),
      through,
    ).periods["groceries"]?.availableAmount;
  }

  it("keeps what is left when a lower amount moves its days too", () => {
    const mondays = weeksCadence(1, "2027-01-04", CREATED);
    const sundays = weeksCadence(1, "2027-01-10", "2027-01-12");
    expect(
      leftOn(
        [
          [CREATED, mondays, 100],
          ["2027-01-12", sundays, 10],
        ],
        "2027-01-12",
      ),
    ).toBe(200);
  });

  // The second move starts a period after the first one's but before the
  // original's, so spending counted once could count again, and the $0 cap
  // then take what is left. The amounts are from a random run that hit it.
  it("keeps what is left under a cap when its days move twice", () => {
    const days = (first: number, second: number) =>
      twiceMonthlyCadence(first, second, "2027-01-06");
    expect(
      leftOn(
        [
          ["2027-01-06", days(10, 28), 100],
          ["2027-02-03", days(10, 11), 100],
          ["2027-02-05", days(13, 19), 100],
        ],
        "2027-02-05",
        0,
        [
          ["2027-01-11", 2.15],
          ["2027-01-19", 26.74],
          ["2027-01-21", 65.69],
          ["2027-01-23", 59.85],
          ["2027-01-25", 16.74],
          ["2027-02-02", 9.09],
        ],
      ),
    ).toBe(19.74);
  });
});
