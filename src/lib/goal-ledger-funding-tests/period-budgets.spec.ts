import { describe, expect, it } from "vitest";

import { calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

// Weeks start on Monday. August and November 2027 each have 5 Mondays.
const MONDAYS: Cadence = { anchorOn: "2026-12-28", every: 1, unit: "week" };

/** A $100 weekly Budget added on Monday 2027-01-04, with no cap. */
function makeGroceries(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  const { targetAmount, ...budget } = makeGoal({
    id: "groceries",
    refills: true,
    createdAt: "2027-01-04",
    cadence: MONDAYS,
    periodAmount: 100,
    // Its 4 weeks in January and February's buffer.
    openingAmount: 482.16,
    targetAmount: undefined,
    ...overrides,
  });
  return targetAmount === undefined ? budget : { ...budget, targetAmount };
}

/** One deposit on the 1st of each month from February 2027. */
const monthlyDeposits = (amount: number, months = 12) =>
  Array.from({ length: months }, (_, index) =>
    makeDeposit(`${shiftIsoMonth("2027-02", index)}-01`, amount),
  );

const START = makeDeposit("2027-01-01", 5000);

function replay(
  budget: BudgetLedgerSavingsGoal,
  transactions: BudgetLedgerTransaction[],
  through: string,
  others: BudgetLedgerSavingsGoal[] = [],
) {
  return computeLedgerGoalFunding(
    [budget, ...others],
    transactions.filter((tx) => tx.date <= through),
    undefined,
    calendarDayMonth(through),
    through,
  );
}

function periodOn(
  through: string,
  spending: BudgetLedgerTransaction[],
  budget = makeGroceries(),
) {
  return replay(budget, [START, ...monthlyDeposits(2000), ...spending], through)
    .periods["groceries"];
}

describe("computeLedgerGoalFunding — what a weekly Budget collects (#1307)", () => {
  const amounts = (spending: BudgetLedgerTransaction[]) =>
    replay(
      makeGroceries(),
      // Exactly what it collects: any less would leave a month short.
      [START, ...monthlyDeposits(434.82, 11), ...spending],
      "2027-12-31",
    )
      .collected["groceries"]?.filter(({ month }) => month < "2028-01")
      .map(({ amount }) => amount);

  const steady = [482.16, ...Array.from({ length: 11 }, () => 434.82)];

  it("is a steady $434.82 a month through 5-week months, from one monthly deposit", () => {
    expect(amounts([])).toEqual(steady);
  });

  it("stays the same when a week is overspent at a month's end", () => {
    expect(amounts([makeGoalPurchase("groceries", "2027-07-30", 150)])).toEqual(
      steady,
    );
  });

  it("collects a whole 5-week month with no buffer while a week crosses into it", () => {
    // Added in the week of July 26, which runs into August, holding only
    // that week's $100 and spending $36 of it by the 31st.
    const budget = makeGroceries({
      createdAt: "2027-07-26",
      openingAmount: 100,
    });
    const { collected } = replay(
      budget,
      [
        makeDeposit("2027-07-01", 100),
        makeGoalPurchase("groceries", "2027-07-28", 36),
        makeDeposit("2027-08-01", 5000),
      ],
      "2027-08-01",
    );
    expect(
      collected["groceries"]?.find(({ month }) => month === "2027-08")?.amount,
    ).toBeGreaterThanOrEqual(500);
  });

  it("counts a new Budget's opening as its first month's collection", () => {
    const { collected, opened } = replay(
      makeGroceries(),
      [START, makeDeposit("2027-01-20", 5000)],
      "2027-01-20",
    );
    expect(opened["groceries"]).toBe(482.16);
    expect(collected["groceries"]).toEqual([
      { amount: 482.16, month: "2027-01" },
      { amount: 434.82, month: "2027-02" },
    ]);
  });
});

describe("computeLedgerGoalFunding — what is left this week (#1307)", () => {
  // The week of Monday November 29 runs to December 5. Every earlier week
  // spends its $100.
  const everyWeekThrough = (last: string) =>
    Array.from({ length: 47 }, (_, week) =>
      new Date(Date.UTC(2027, 0, 5 + 7 * week)).toISOString().slice(0, 10),
    )
      .filter((day) => day <= last)
      .map((day) => makeGoalPurchase("groceries", day, 100));
  const crossing = [
    ...everyWeekThrough("2027-11-23"),
    makeGoalPurchase("groceries", "2027-11-30", 36),
  ];

  it.each([
    ["on the month's last day", "2027-11-30", 64, 0],
    ["the same on the next month's first", "2027-12-01", 64, 0],
    ["and carries over into the next week", "2027-12-06", 164, 64],
  ])("has $64.00 left %s", (_, day, left, carriedOver) => {
    expect(periodOn(day, crossing)).toMatchObject({
      availableAmount: left,
      carriedOverAmount: carriedOver,
    });
  });

  it("says when the week starts and ends", () => {
    expect(periodOn("2027-12-01", crossing)).toMatchObject({
      end: "2027-12-05",
      start: "2027-11-29",
    });
  });

  it("spends ahead past the week's amount, which comes off the next week", () => {
    const spending = [makeGoalPurchase("groceries", "2027-01-05", 150)];
    expect(periodOn("2027-01-05", spending)?.availableAmount).toBe(-50);
    expect(periodOn("2027-01-11", spending)?.availableAmount).toBe(50);
  });

  it("is never more than a short month's deposits brought in", () => {
    const { periods } = replay(
      makeGroceries({ openingAmount: 30 }),
      [makeDeposit("2027-01-01", 30)],
      "2027-01-04",
    );
    expect(periods["groceries"]?.availableAmount).toBe(30);
  });

  it("doesn't owe weeks a month never funded to the next month", () => {
    const { periods } = replay(
      makeGroceries({ openingAmount: 30 }),
      [makeDeposit("2027-01-01", 30), makeDeposit("2027-02-01", 5000)],
      "2027-02-01",
    );
    expect(periods["groceries"]).toMatchObject({
      availableAmount: 130,
      carriedOverAmount: 30,
    });
  });

  it("adds money earmarked for it", () => {
    expect(
      periodOn("2027-01-06", [makeEarmark("groceries", "2027-01-06", 25)])
        ?.availableAmount,
    ).toBe(125);
  });
});

describe("computeLedgerGoalFunding — a weekly Budget's carryover cap (#1307)", () => {
  const trip = makeGoal({
    id: "trip",
    priority: 2,
    createdAt: "2027-01-04",
    targetAmount: 100_000,
  });

  it.each([
    [0, 100, 0],
    [50, 150, 50],
    [500, 160, 60],
  ])(
    "of $%d leaves $%d for the week after one with $60 unspent",
    (cap, left, carriedOver) => {
      expect(
        periodOn(
          "2027-01-11",
          [makeGoalPurchase("groceries", "2027-01-05", 40)],
          makeGroceries({ targetAmount: cap }),
        ),
      ).toMatchObject({
        availableAmount: left,
        carriedOverAmount: carriedOver,
      });
    },
  );

  it("gives what passes it to the goals as the next week starts", () => {
    const tripFunding = (through: string) =>
      replay(
        makeGroceries({ targetAmount: 0 }),
        [
          makeDeposit("2027-01-01", 482.16),
          makeGoalPurchase("groceries", "2027-01-05", 40),
        ],
        through,
        [trip],
      ).funded["trip"];
    expect(tripFunding("2027-01-10")).toBe(0);
    expect(tripFunding("2027-01-11")).toBe(60);
  });

  it("uses it for the rest of a month its deposits left short instead", () => {
    // $300 of the $482.16 January needs. The first week spends nothing, so
    // its $100 counts towards the $182.16 still to come.
    const { funded, periods } = replay(
      makeGroceries({ openingAmount: 300, targetAmount: 0 }),
      [makeDeposit("2027-01-01", 300), makeDeposit("2027-01-12", 82.16)],
      "2027-01-12",
      [trip],
    );
    expect(funded).toEqual({ groceries: 382.16, trip: 0 });
    expect(periods["groceries"]?.availableAmount).toBe(100);
  });
});

describe("computeLedgerGoalFunding — changing what a Budget repeats (#1307)", () => {
  const monthly = { monthlyAmount: 400, priority: 1 };

  it("starts the current week whole and leaves past months as they were", () => {
    const { cadence, periodAmount, ...rest } = makeGroceries({
      openingAmount: 400,
      createdAt: "2027-01-01",
    });
    const before = { ...rest, monthlyAmount: 400 };
    const after = {
      ...rest,
      cadence,
      periodAmount,
      priorSettings: { "2027-03-10": monthly },
    };
    const transactions = [
      START,
      ...monthlyDeposits(400),
      makeGoalPurchase("groceries", "2027-02-10", 380),
      makeGoalPurchase("groceries", "2027-03-02", 390),
    ];
    const pastMonths = (budget: BudgetLedgerSavingsGoal) => {
      const { collected, funded, unassigned } = replay(
        budget,
        transactions,
        "2027-02-28",
      );
      return { collected, funded, unassigned };
    };
    expect(pastMonths(after)).toEqual(pastMonths(before));
    // The week starts with its $100, beside January's and February's $420.
    expect(
      replay(
        after,
        [...transactions, makeDeposit("2027-03-10", 2000)],
        "2027-03-10",
      ).periods["groceries"],
    ).toMatchObject({ availableAmount: 520, carriedOverAmount: 420 });
  });

  it("gives back money the month no longer needs", () => {
    const { cadence, periodAmount, ...rest } = makeGroceries({
      openingAmount: 1000,
      createdAt: "2027-01-01",
    });
    const { funded, periods } = replay(
      {
        ...rest,
        cadence,
        periodAmount,
        priorSettings: {
          "2027-01-27": { ...monthly, monthlyAmount: 1000 },
        },
      },
      [START],
      "2027-01-27",
    );
    // It keeps the week's $100, February's $82.16 buffer and the $434.82 it
    // collects for February (#1376).
    expect(funded["groceries"]).toBe(616.98);
    expect(periods["groceries"]).toMatchObject({
      availableAmount: 100,
      carriedOverAmount: 0,
    });
  });

  it("changes the current week by the difference when only its amount changes", () => {
    const { periods } = replay(
      makeGroceries({
        periodAmount: 120,
        priorSettings: {
          "2027-01-13": { cadence: MONDAYS, periodAmount: 100, priority: 1 },
        },
      }),
      [
        START,
        makeGoalPurchase("groceries", "2027-01-05", 90),
        makeGoalPurchase("groceries", "2027-01-12", 30),
        makeDeposit("2027-01-13", 1000),
      ],
      "2027-01-13",
    );
    // $10 from last week, and $120 less the $30 already spent.
    expect(periods["groceries"]).toMatchObject({
      availableAmount: 100,
      carriedOverAmount: 10,
    });
  });
});
