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
const WEEKLY_FROM_MARCH = {
  cadence: { ...MONDAYS, anchorOn: "2027-03-01" },
  periodAmount: 100,
};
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
      // Created later, so the Budget opens with all it needs.
      makeGoal({
        createdAt: "2027-01-05",
        id: "trip",
        priority: 2,
        targetAmount: 50_000,
      }),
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

  it("keeps what was left when its week started earlier", () => {
    // From Sunday the 10th, not Monday the 11th: $10 from each week.
    expect(
      leftOn("2027-01-14", startingOn("2027-01-10"), spending),
    ).toMatchObject({ availableAmount: 20, carriedOverAmount: 10 });
  });

  it("keeps what was carried over when its week was overspent", () => {
    // $100 left from last week, then $220 spent.
    expect(
      leftOn("2027-01-14", startingOn("2027-01-08"), [["2027-01-12", 220]])
        ?.availableAmount,
    ).toBe(-20);
  });

  it("keeps the whole week under a $0 cap when it moves earlier", () => {
    // $80 spent last week, since the new start on Friday the 8th.
    expect(
      leftOn("2027-01-14", startingOn("2027-01-08"), [["2027-01-09", 80]], 0)
        ?.availableAmount,
    ).toBe(100);
  });

  it("takes spending ahead off a week that has started since", () => {
    // $130 over by the 12th, then a new week from Wednesday the 13th.
    expect(
      leftOn("2027-01-14", startingOn("2027-01-13"), [["2027-01-12", 330]])
        ?.availableAmount,
    ).toBe(-30);
  });

  it("has a whole week when one has started since with nothing spent in it", () => {
    // From Wednesday the 13th, after both. Its $100 tops up the $20 left.
    expect(
      leftOn("2027-01-14", startingOn("2027-01-13"), spending),
    ).toMatchObject({ availableAmount: 100, carriedOverAmount: 0 });
  });

  it("starts a whole period and keeps what it carried over when it repeats another way", () => {
    expect(
      leftOn(
        "2027-01-14",
        { cadence: twiceMonthlyCadence(1, 15, "2027-01-14") },
        spending,
      ),
    ).toMatchObject({ availableAmount: 110, carriedOverAmount: 10 });
  });
});

describe("computeLedgerGoalFunding — a second change in one period (#1307)", () => {
  const CREATED = "2027-03-03";
  const SUNDAYS: Cadence = { anchorOn: "2027-02-28", every: 1, unit: "week" };

  /** What a Budget last changed as `settings` says has left on `through`. */
  function leftAfter(
    settings: Partial<BudgetLedgerSavingsGoal>,
    spending: [CalendarDay, number],
    through: CalendarDay,
  ) {
    const { periods } = computeLedgerGoalFunding(
      [
        makeGoal({
          createdAt: CREATED,
          id: "groceries",
          openingAmount: 551.8,
          refills: true,
          targetAmount: 0,
          ...settings,
        }),
      ],
      [
        makeDeposit("2027-03-01", 5000),
        makeGoalPurchase("groceries", ...spending),
        makeDeposit(through, 1000),
      ],
      undefined,
      calendarDayMonth(through),
      through,
    );
    return periods["groceries"]?.availableAmount;
  }
  const before = { priority: 1, targetAmount: 0 };

  it("counts what was spent the day the Budget was created", () => {
    expect(
      leftAfter(
        {
          cadence: SUNDAYS,
          periodAmount: 100,
          priorSettings: { "2027-03-05": { ...before, ...WEEKLY_FROM_MARCH } },
        },
        [CREATED, 80],
        "2027-03-05",
      ),
    ).toBe(20);
  });

  it("counts what was spent the day a monthly Budget became weekly before the change", () => {
    expect(
      leftAfter(
        {
          cadence: SUNDAYS,
          periodAmount: 100,
          priorSettings: {
            "2027-03-18": { ...before, monthlyAmount: 400 },
            "2027-03-20": { ...before, ...WEEKLY_FROM_MARCH },
          },
        },
        ["2027-03-18", 60],
        "2027-03-20",
      ),
    ).toBe(340);
  });

  it("keeps a restarted period whole when its amount is raised later", () => {
    const cadence = twiceMonthlyCadence(1, 15, "2027-03-18");
    expect(
      leftAfter(
        {
          cadence,
          periodAmount: 220,
          priorSettings: {
            "2027-03-18": { ...before, ...WEEKLY_FROM_MARCH },
            "2027-03-22": { ...before, cadence, periodAmount: 200 },
          },
        },
        ["2027-03-16", 70],
        "2027-03-22",
      ),
    ).toBe(220);
  });
});
