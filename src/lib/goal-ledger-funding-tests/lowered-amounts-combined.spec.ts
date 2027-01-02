import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import {
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

const WEEKLY = weeksCadence(1, CREATED, CREATED);
const TWICE_MONTHLY = twiceMonthlyCadence(1, 15, CREATED);
const weekly = (amount: number, cap?: number) => ({
  amount,
  cadence: WEEKLY,
  cap,
});

describe("computeLedgerGoalFunding — several changes in a row (#1376)", () => {
  const twice: Scenario = {
    changes: [
      ["2027-01-05", weekly(80)],
      ["2027-01-06", weekly(100)],
    ],
    first: weekly(60),
  };

  it("has the same left after raising twice as after raising once", () => {
    const deposits = [["2027-01-07", 50]] as const;
    const once: Scenario = {
      changes: [["2027-01-05", weekly(100)]],
      deposits,
      first: weekly(60),
    };
    expect(figuresOn("2027-01-07", { ...twice, deposits }).left).toBe(
      figuresOn("2027-01-07", once).left,
    );
  });

  it("isn't a raise to put an amount back after a deposit", () => {
    const deposits = [["2027-01-06", 5]] as const;
    const first = weekly(100, 0);
    const restored: Scenario = {
      changes: [
        ["2027-01-05", weekly(60, 0)],
        ["2027-01-07", first],
      ],
      deposits,
      first,
      opensWith: 100,
    };
    expect(figuresOn("2027-01-11", restored)).toMatchObject({
      kept: 5,
      left: 100,
    });
  });

  it("moves the same money with a lower amount waiting as without", () => {
    const cadence = weeksCadence(1, "2027-01-03", "2027-01-07");
    const moved = { amount: 100, cadence };
    const scenario: Scenario = {
      changes: [["2027-01-07", moved]],
      deposits: [["2027-01-05", 2000]],
      first: weekly(100),
    };
    const putBack: Scenario = {
      ...scenario,
      changes: [
        ["2027-01-06", weekly(50)],
        ["2027-01-07", { ...moved, amount: 50 }],
        ["2027-01-08", moved],
      ],
    };
    expect(figuresOn("2027-01-31", putBack)).toEqual(
      figuresOn("2027-01-31", scenario),
    );
  });

  it("shows next month with all it can take while a lower amount waits", () => {
    const first = weekly(100);
    const scenario: Scenario = {
      changes: [["2027-01-12", weekly(60)]],
      deposits: [
        ["2027-01-05", 100],
        ["2027-01-13", 9000],
      ],
      first,
    };
    const waiting = figuresOn("2027-01-13", scenario);
    expect(waiting.ahead).toBe(260.89);
    expect(figuresOn("2027-01-18", scenario).ahead).toBe(waiting.ahead);
  });

  it("doesn't let money a move kept back pay for a raise", () => {
    const moved = twiceMonthlyCadence(5, 20, CREATED);
    const scenario: Scenario = {
      changes: [
        ["2027-01-17", { amount: 120, cadence: TWICE_MONTHLY }],
        ["2027-01-20", { amount: 130, cadence: TWICE_MONTHLY }],
      ],
      deposits: [["2027-01-16", 900]],
      first: { amount: 100, cadence: moved },
    };
    expect(figuresOn("2027-01-20", scenario).left).toBe(
      figuresOn("2027-01-19", {
        ...scenario,
        changes: scenario.changes?.slice(0, 1),
      }).left,
    );
  });

  it("can't clear money spent ahead across the turn of a month", () => {
    const amount = (dollars: number) => ({
      amount: dollars,
      cadence: TWICE_MONTHLY,
    });
    const untouched: Scenario = {
      deposits: [
        ["2027-01-21", 900],
        ["2027-02-02", 20_000],
      ],
      first: amount(100),
      spending: [
        ["2027-01-05", 114],
        ["2027-01-09", 40],
        ["2027-01-16", 43],
        ["2027-01-18", 50],
        ["2027-01-26", 77],
        ["2027-01-28", 97],
      ],
    };
    const cycled: Scenario = {
      ...untouched,
      changes: [
        ["2027-01-31", amount(20)],
        ["2027-02-01", amount(100)],
      ],
    };
    // $300 for its three periods less the $421 it spent.
    expect(figuresOn("2027-02-02", cycled).left).toBe(-121);
  });
});

describe("computeLedgerGoalFunding — a raise no deposit has paid for (#1376)", () => {
  const twiceMonthly = (amount: number, cap?: number) => ({
    amount,
    cadence: TWICE_MONTHLY,
    cap,
  });
  /** Left and held on `day`, with the last change and without it. */
  const withAndWithoutLast = (day: string, scenario: Scenario) => {
    const { changes = [] } = scenario;
    const [raised, before] = [changes, changes.slice(0, -1)].map((made) => {
      const { held, left } = figuresOn(day, { ...scenario, changes: made });
      return { held, left };
    });
    return { before, raised };
  };

  // $40 pays part of the first raise, and nothing pays any of the second.
  it.each([undefined, 0])(
    "changes nothing in the next period after a part-paid one, with a cap of %s",
    (cap) => {
      const { before, raised } = withAndWithoutLast("2027-01-15", {
        changes: [
          ["2027-01-10", twiceMonthly(130, cap)],
          ["2027-01-14", twiceMonthly(160, cap)],
        ],
        deposits: [["2027-01-12", 40]],
        first: twiceMonthly(100, cap),
      });
      expect(raised).toEqual(before);
    },
  );

  it("changes nothing in the next month after a move to other days", () => {
    const { before, raised } = withAndWithoutLast("2027-02-15", {
      changes: [
        ["2027-01-13", weekly(120, 50)],
        ["2027-01-15", weekly(180, 50)],
      ],
      deposits: [["2027-01-06", 3000]],
      first: {
        amount: 100,
        cadence: weeksCadence(1, "2027-01-07", CREATED),
        cap: 50,
      },
    });
    expect(raised).toEqual(before);
  });

  it("is paid for by a deposit that only next month needed", () => {
    const twice = (amount: number) => ({
      amount,
      cadence: TWICE_MONTHLY,
      cap: 0,
    });
    // The month needs nothing more: it spent $100 before it was lowered.
    const undone = figuresOn("2027-04-02", {
      changes: [
        ["2027-01-20", twice(50)],
        ["2027-01-21", twice(100)],
      ],
      deposits: ["2027-01-05", "2027-01-22", "2027-02-05", "2027-03-05"].map(
        (day) => [day, 1500],
      ),
      first: twice(100),
      spending: [["2027-01-18", 100]],
    });
    expect(undone.left).toBe(100);
  });

  it("shows what part of it was paid ahead once next month begins", () => {
    const twice = (amount: number) => ({ amount, cadence: TWICE_MONTHLY });
    const undone = figuresOn("2027-02-02", {
      changes: [
        ["2027-01-20", twice(50)],
        ["2027-01-21", twice(100)],
      ],
      deposits: [["2027-01-22", 650]],
      first: twice(100),
      spending: [["2027-01-18", 100]],
    });
    expect(undone.left).toBe(200);
  });

  it("adds nothing when a period no deposit filled is lowered", () => {
    const every2 = (amount: number) => ({
      amount,
      cadence: weeksCadence(2, CREATED, CREATED),
    });
    const short: Scenario = {
      deposits: [["2027-04-02", 100]],
      changes: [],
      first: every2(120),
    };
    const { left } = figuresOn("2027-04-08", {
      ...short,
      changes: [["2027-04-08", every2(119.99)]],
    });
    expect(left).toBeLessThanOrEqual(figuresOn("2027-04-08", short).left);
  });

  it("is forgotten once the amount is lowered below the first one", () => {
    const scenario: Scenario = {
      changes: [
        ["2027-01-12", weekly(100, 0)],
        ["2027-01-19", weekly(40, 0)],
      ],
      first: weekly(60, 0),
    };
    expect(figuresOn("2027-02-09", scenario).left).toBe(40);
  });
});

describe("computeLedgerGoalFunding — a dearer repeat (#1376)", () => {
  // The $482.16 it holds doesn't cover the two $400 periods January needs.
  const dearer: Scenario = {
    changes: [["2027-01-05", { amount: 400, cadence: TWICE_MONTHLY, cap: 0 }]],
    first: weekly(100, 0),
  };

  it("uses what it holds at once, first for the period it is in", () => {
    // $482.16 less the first $400: $82.16 is left for the 15th.
    expect(figuresOn("2027-01-05", dearer)).toMatchObject({
      held: 482.16,
      left: 400,
    });
  });

  it("has the whole amount once a deposit covers the month", () => {
    const deposits = [["2027-01-07", 5000]] as const;
    expect(figuresOn("2027-01-07", { ...dearer, deposits }).left).toBe(400);
  });

  it("replays the same whatever else happens on the days between", () => {
    const nothing = [6, 11, 13, 18, 20, 25].map(
      (day) => [`2027-01-${String(day).padStart(2, "0")}`, 0] as const,
    );
    expect(figuresOn("2027-01-27", { ...dearer, deposits: nothing })).toEqual(
      figuresOn("2027-01-27", dearer),
    );
  });
});

describe("computeLedgerGoalFunding — money past a carryover cap (#1376)", () => {
  it("fills a waiting Budget before the Goals as a month begins", () => {
    // $400 is left of January, and $0 may be carried over.
    const monthly: Scenario = { first: { amount: 400, cap: 0 } };
    expect(figuresOn("2027-02-01", monthly)).toMatchObject({
      held: 0,
      rent: 400,
      trip: 0,
    });
  });

  it("does the same once a lower cap applies", () => {
    const lowered: Scenario = {
      changes: [["2027-01-20", { amount: 400, cap: 50 }]],
      first: { amount: 400 },
    };
    expect(figuresOn("2027-01-31", lowered).held).toBe(400);
    expect(figuresOn("2027-02-01", lowered)).toMatchObject({
      held: 50,
      rent: 350,
      trip: 0,
    });
  });
});
