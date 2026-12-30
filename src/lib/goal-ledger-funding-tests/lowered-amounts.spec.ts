import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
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

const WEEKLY = weeksCadence(1, CREATED, CREATED);
const TWICE_MONTHLY = twiceMonthlyCadence(1, 15, CREATED);
const CUT = "2027-01-12";
const RESTORED = "2027-01-13";

const weekly = (amount: number, cap?: number) => ({
  amount,
  cadence: WEEKLY,
  cap,
});

/** A weekly $100 Budget cut to $60 in its second week. */
const lowered = (cap?: number): Scenario => ({
  changes: [[CUT, weekly(60, cap)]],
  first: weekly(100, cap),
});

/** The same, with its amount put back the next day. */
const restored = (cap?: number): Scenario => ({
  changes: [
    [CUT, weekly(60, cap)],
    [RESTORED, weekly(100, cap)],
  ],
  first: weekly(100, cap),
});

describe("computeLedgerGoalFunding — a lower amount (#1376)", () => {
  // It opens with $482.16. The new amount needs the week's $60, $120 for the
  // later weeks and a $49.32 buffer, beside what the first week left.
  it.each([
    [undefined, 160, 329.32],
    [500, 160, 329.32],
    [50, 110, 279.32],
    [0, 60, 229.32],
  ])("keeps what a weekly one needs with a cap of %s", (cap, left, held) => {
    expect(figuresOn(CUT, lowered(cap))).toMatchObject({ held, left });
  });

  it("shares what it releases with a waiting Budget first", () => {
    expect(figuresOn(CUT, lowered())).toMatchObject({ rent: 152.84, trip: 0 });
  });

  it("gives the Goals what the Budgets don't need", () => {
    const { changes } = lowered();
    // The deposit fills rent for both months and February's groceries.
    const scenario: Scenario = {
      changes,
      deposits: [["2027-01-05", 1434.82]],
      first: weekly(100),
    };
    const { ahead, held, rent, trip } = figuresOn(CUT, scenario);
    // $152.84, and $173.93 of February's collection.
    expect({ ahead, held, rent, trip }).toEqual({
      ahead: 260.89,
      held: 590.21,
      rent: 1000,
      trip: 326.77,
    });
  });

  it("refills a Ledger below zero before sharing", () => {
    const { rent, total } = figuresOn(CUT, {
      ...lowered(),
      expenses: [["2027-01-08", 100]],
    });
    expect({ rent, total }).toEqual({ rent: 52.84, total: 382.16 });
  });

  it("keeps what a monthly one carried over", () => {
    const monthly: Scenario = {
      changes: [["2027-02-12", { amount: 240 }]],
      deposits: [["2027-02-01", 1800]],
      first: { amount: 400 },
    };
    expect(figuresOn("2027-02-12", monthly)).toMatchObject({
      ahead: 240,
      held: 880,
      left: 640,
    });
  });

  it("never counts as income towards a Goal's date", () => {
    const deposits = [["2027-01-05", 2000]] as const;
    const untouched = { deposits, first: weekly(100) };
    expect(figuresOn(CUT, { ...lowered(), deposits }).inflows).toEqual(
      figuresOn(CUT, untouched).inflows,
    );
  });

  it("changes nothing when it is put back the same day", () => {
    const sameDay: Scenario = {
      changes: [[CUT, weekly(100)]],
      first: weekly(100),
    };
    expect(figuresOn(CUT, sameDay)).toEqual(
      figuresOn(CUT, { first: weekly(100) }),
    );
  });

  it("releases what moving its days had kept back", () => {
    const sundays = weeksCadence(1, "2027-01-10", CUT);
    const moved = { amount: 100, cadence: sundays };
    const cut = { amount: 60, cadence: sundays };
    const { held, left } = figuresOn(RESTORED, {
      changes: [
        [CUT, moved],
        [RESTORED, cut],
      ],
      first: weekly(100),
    });
    // $160 left, the weeks of the 17th, 24th and 31st, and no surplus.
    expect({ held, left }).toEqual({ held: 340, left: 160 });
  });

  it("releases what a slower repeat doesn't need", () => {
    const { held, left } = figuresOn(CUT, {
      changes: [[CUT, { amount: 60, cadence: TWICE_MONTHLY }]],
      first: weekly(100),
    });
    // The first week's $100, and $60 for each half of January.
    expect({ held, left }).toEqual({ held: 220, left: 160 });
  });

  it("releases what a monthly amount doesn't need", () => {
    expect(
      figuresOn(CUT, {
        changes: [[CUT, { amount: 150 }]],
        first: weekly(100),
      }),
    ).toMatchObject({ carriedOver: 100, held: 250, left: 250 });
  });
});

describe("computeLedgerGoalFunding — a lower amount after spending (#1376)", () => {
  const spent = (amount: number, scenario: Scenario): Scenario => ({
    ...scenario,
    spending: [["2027-01-11", amount]],
  });

  it("has nothing left once the week's money is spent", () => {
    expect(figuresOn(CUT, spent(100, lowered(0))).left).toBe(0);
  });

  it("keeps what is still carried over", () => {
    // $130 took the week's $100 and $30 of the week before.
    expect(figuresOn(CUT, spent(130, lowered())).left).toBe(70);
  });

  it("still shows money that was spent ahead", () => {
    const first = figuresOn(CUT, spent(130, { first: weekly(100, 0) }));
    expect(first.left).toBe(-30);
    expect(figuresOn(CUT, spent(130, lowered(0))).left).toBe(-30);
  });

  it("starts the next week with its whole new amount", () => {
    expect(figuresOn("2027-01-18", spent(100, lowered(0))).left).toBe(60);
  });

  it("can't clear money spent ahead by raising it again", () => {
    const deposits = [["2027-01-14", 5000]] as const;
    const after = spent(130, { ...restored(0), deposits });
    expect(figuresOn(RESTORED, after).left).toBe(-30);
    expect(figuresOn("2027-01-14", after).left).toBe(-30);
  });

  it("can't clear a month's spending ahead either", () => {
    const monthly: Scenario = {
      changes: [
        [CUT, { amount: 240 }],
        [RESTORED, { amount: 400 }],
      ],
      deposits: [["2027-01-14", 5000]],
      first: { amount: 400 },
      spending: [["2027-01-11", 500]],
    };
    expect(figuresOn(CUT, monthly).left).toBe(-100);
    expect(figuresOn("2027-01-14", monthly).left).toBe(-100);
  });
});

describe("computeLedgerGoalFunding — spending on the day of a change (#1376)", () => {
  const monthly = (changes: Scenario["changes"]): Scenario => ({
    changes,
    first: { amount: 400 },
    spending: [[CUT, 300]],
  });

  it("never gives back what was spent that day", () => {
    const { left, rent } = figuresOn(CUT, monthly([[CUT, { amount: 240 }]]));
    expect({ left, rent }).toEqual({ left: 0, rent: 100 });
  });

  it("changes nothing for a raise", () => {
    expect(figuresOn(CUT, monthly([[CUT, { amount: 500 }]])).left).toBe(100);
  });

  it("matches spending the day before when it becomes monthly", () => {
    const toMonthly = (spentOn: string): Scenario => ({
      changes: [[CUT, { amount: 60 }]],
      first: { amount: 100, cadence: weeksCadence(1, CREATED, CREATED) },
      spending: [[spentOn, 90]],
    });
    expect(figuresOn(CUT, toMonthly(CUT))).toEqual(
      figuresOn(CUT, toMonthly("2027-01-11")),
    );
  });

  it("counts it after the change once a new Budget took what was freed", () => {
    const at = (time: string) => new Date(`${CUT}T${time}:00Z`);
    const food = makeGoal({
      createdAt: CREATED,
      id: "food",
      monthlyAmount: 100,
      openingAmount: 400,
      priorSettings: { [CUT]: { monthlyAmount: 400, priority: 1 } },
      refills: true,
    });
    const fuel = makeGoal({
      createdAt: CUT,
      createdAtTime: at("09:00").toISOString(),
      id: "fuel",
      monthlyAmount: 200,
      openingAmount: 200,
      priority: 2,
      refills: true,
    });
    delete food.targetAmount;
    delete fuel.targetAmount;
    const { funded, unassigned } = computeLedgerGoalFunding(
      [food, fuel],
      [
        makeDeposit(CREATED, 400, {
          createdAt: new Date("2027-01-01T00:00:00Z"),
        }),
        { ...makeGoalPurchase("food", CUT, 300), createdAt: at("18:00") },
      ],
    );
    expect(funded["fuel"]).toBe(200);
    expect(unassigned).toBeGreaterThanOrEqual(0);
  });

  it("keeps what a Goal spent the day its target came down", () => {
    // It holds $800 of the $1,200 until then.
    const { funded, owed } = computeLedgerGoalFunding(
      [
        makeGoal({
          id: "trip",
          priorSettings: { [CUT]: { priority: 1, targetAmount: 1000 } },
          targetAmount: 500,
        }),
        makeGoal({ id: "bike", priority: 2, targetAmount: 1000 }),
      ],
      [makeDeposit(CREATED, 1200), makeGoalPurchase("trip", CUT, 700)],
    );
    expect({ funded, owed: owed["trip"] ?? 0 }).toEqual({
      funded: { bike: 500, trip: 700 },
      owed: 0,
    });
  });
});

describe("computeLedgerGoalFunding — a raised amount (#1376)", () => {
  it.each([undefined, 500, 50, 0])(
    "changes nothing before a deposit with a cap of %s",
    (cap) => {
      const { held, left } = figuresOn(CUT, lowered(cap));
      expect(figuresOn(RESTORED, restored(cap))).toMatchObject({ held, left });
    },
  );

  it("starts a new week at the earlier amount until a deposit", () => {
    expect(figuresOn("2027-01-18", restored(0)).left).toBe(60);
  });

  it("adds the difference once a deposit covers it", () => {
    const scenario = {
      ...restored(),
      deposits: [["2027-01-14", 5000]] as const,
    };
    expect(figuresOn("2027-01-14", scenario).left).toBe(200);
  });

  it("adds only what a smaller deposit brings", () => {
    const scenario = {
      ...restored(),
      deposits: [["2027-01-14", 25]] as const,
    };
    expect(figuresOn("2027-01-14", scenario).left).toBe(185);
  });

  it("leaves a monthly one as it was before a deposit", () => {
    const raised: Scenario = {
      changes: [[CUT, { amount: 600 }]],
      first: { amount: 400 },
    };
    expect(figuresOn(CUT, raised)).toMatchObject({ held: 400, left: 400 });
  });
});

describe("computeLedgerGoalFunding — a Ledger's total (#1376)", () => {
  it.each<[string, Scenario]>([
    ["lowered", lowered()],
    ["lowered with a $0 cap", lowered(0)],
    ["restored", restored(50)],
    ["made monthly", { ...lowered(), changes: [[CUT, { amount: 100 }]] }],
  ])("stays the same when an amount is %s", (_, scenario) => {
    expect(figuresOn("2027-01-20", scenario).total).toBe(482.16);
  });
});
