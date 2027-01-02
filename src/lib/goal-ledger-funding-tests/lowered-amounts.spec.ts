import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import {
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

const WEEKLY = weeksCadence(1, CREATED, CREATED);
const TWICE_MONTHLY = twiceMonthlyCadence(1, 15, CREATED);
const CUT = "2027-01-12";
const RESTORED = "2027-01-13";
const NEXT_WEEK = "2027-01-18";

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

const restoredOn = (day: string, cap?: number): Scenario => ({
  changes: [
    [CUT, weekly(60, cap)],
    [day, weekly(100, cap)],
  ],
  first: weekly(100, cap),
});

/** The same, with its amount put back the next day. */
const restored = (cap?: number) => restoredOn(RESTORED, cap);

describe("computeLedgerGoalFunding — a lower amount (#1376)", () => {
  // It opens with $482.16. The first week's $100 is left when the second
  // begins, as far as the cap allows.
  it.each([
    [undefined, 200, 260],
    [500, 200, 260],
    [50, 150, 110],
    [0, 100, 60],
  ])(
    "leaves this week alone and adds the new amount to the next with a cap of %s",
    (cap, now, next) => {
      expect(figuresOn(CUT, lowered(cap))).toMatchObject({
        held: figuresOn(CUT, { first: weekly(100, cap) }).held,
        left: now,
      });
      expect(figuresOn(NEXT_WEEK, lowered(cap)).left).toBe(next);
    },
  );

  it("gives nothing back without a cap", () => {
    expect(figuresOn("2027-02-28", lowered())).toMatchObject({
      held: 482.16,
      rent: 0,
      trip: 0,
    });
  });

  it("gives back only what is past the cap as the next week begins", () => {
    const { changes } = lowered(50);
    // $100 is unspent, all of it this week's.
    const capped: Scenario = {
      changes,
      first: weekly(100, 50),
      spending: [["2027-01-05", 100]],
    };
    expect(figuresOn(CUT, capped)).toMatchObject({ left: 100, rent: 0 });
    expect(figuresOn(NEXT_WEEK, capped)).toMatchObject({
      carriedOver: 50,
      left: 110,
      rent: 50,
    });
  });

  it("adds nothing to a week that has the new amount already", () => {
    // Only $80 of the week's $100 was funded.
    const short: Scenario = {
      changes: [["2027-01-05", weekly(60, 50)]],
      deposits: [["2027-01-06", 5000]],
      first: weekly(100, 50),
      opensWith: 80,
    };
    expect(figuresOn("2027-01-06", short).left).toBe(80);
    expect(figuresOn("2027-01-11", short)).toMatchObject({
      carriedOver: 50,
      left: 110,
    });
  });

  it("fills a week short of the new amount up to it", () => {
    const { left } = figuresOn("2027-01-06", {
      changes: [["2027-01-05", weekly(60)]],
      deposits: [["2027-01-06", 5000]],
      first: weekly(100),
      opensWith: 30,
    });
    expect(left).toBe(60);
  });

  it("uses what it set aside for later months before collecting more", () => {
    // $400 for January, and $400 set aside for February.
    const monthly: Scenario = {
      changes: [[CUT, { amount: 100, cap: 0 }]],
      deposits: [
        ["2027-01-05", 900],
        ["2027-04-02", 600],
      ],
      first: { amount: 400, cap: 0 },
    };
    expect(figuresOn(CUT, monthly)).toMatchObject({ held: 800, left: 400 });
    expect(figuresOn("2027-02-01", monthly)).toMatchObject({
      ahead: 100,
      held: 400,
      kept: 200,
      left: 100,
    });
    expect(figuresOn("2027-04-01", monthly)).toMatchObject({
      ahead: 100,
      kept: 0,
      left: 100,
    });
    // May has its $100, so all of April's deposit is for "rent" and the Goal.
    expect(figuresOn("2027-04-02", monthly).held).toBe(200);
  });

  it("keeps what a monthly one carried over", () => {
    const monthly: Scenario = {
      changes: [["2027-02-12", { amount: 240 }]],
      deposits: [["2027-02-01", 1800]],
      first: { amount: 400 },
    };
    expect(figuresOn("2027-02-12", monthly)).toMatchObject({
      ahead: 240,
      held: 1200,
      kept: 160,
      left: 800,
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

  it("adds nothing to a week that a move begins with more left", () => {
    const cadence = weeksCadence(1, "2027-01-13", RESTORED);
    const { held, left } = figuresOn(RESTORED, {
      changes: [
        [CUT, weekly(60)],
        [RESTORED, { amount: 60, cadence }],
      ],
      first: weekly(100),
    });
    expect({ held, left }).toEqual({ held: 482.16, left: 200 });
  });

  it.each([
    ["twice a month", { amount: 60, cadence: TWICE_MONTHLY }],
    ["monthly", { amount: 60 }],
  ])("keeps what is left when it becomes %s for less", (_, change) => {
    const { held, left } = figuresOn(CUT, {
      changes: [[CUT, change]],
      first: weekly(100),
    });
    expect({ held, left }).toEqual({ held: 482.16, left: 200 });
  });

  it("fills a dearer month from what it holds", () => {
    expect(
      figuresOn(CUT, {
        changes: [[CUT, { amount: 150 }]],
        first: weekly(100),
      }),
    ).toMatchObject({ carriedOver: 100, held: 482.16, left: 250 });
  });
});

describe("computeLedgerGoalFunding — a lower amount after spending (#1376)", () => {
  const spent = (amount: number, scenario: Scenario): Scenario => ({
    ...scenario,
    spending: [["2027-01-11", amount]],
  });

  it("has only what is left of the week's money", () => {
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

describe("computeLedgerGoalFunding — a raised amount (#1376)", () => {
  it.each([undefined, 500, 50, 0])(
    "changes nothing before a deposit with a cap of %s",
    (cap) => {
      const { held, left } = figuresOn(CUT, lowered(cap));
      expect(figuresOn(RESTORED, restored(cap))).toMatchObject({ held, left });
    },
  );

  it("changes nothing when it puts back a cut from the same week", () => {
    const deposits = [["2027-01-14", 25]] as const;
    expect(figuresOn("2027-02-28", { ...restored(0), deposits })).toEqual(
      figuresOn("2027-02-28", { deposits, first: weekly(100, 0) }),
    );
  });

  it("starts a new week at the earlier amount until a deposit", () => {
    const later = restoredOn("2027-01-19", 0);
    expect(figuresOn("2027-01-25", later).left).toBe(60);
  });

  it.each([
    ["the difference once a deposit covers it", 5000, 300],
    ["only what a smaller deposit brings", 25, 285],
  ])("adds %s", (_, paid, left) => {
    const scenario = {
      ...restoredOn("2027-01-19"),
      deposits: [["2027-01-20", paid]] as const,
    };
    expect(figuresOn("2027-01-19", scenario).left).toBe(260);
    expect(figuresOn("2027-01-20", scenario).left).toBe(left);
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
