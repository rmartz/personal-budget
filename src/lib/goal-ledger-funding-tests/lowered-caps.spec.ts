import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import {
  type Amount,
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

// $300 a month, all of January's unspent, and $200 of it spent on February 3.
const monthly: Scenario = {
  first: { amount: 300 },
  spending: [["2027-02-03", 200]],
};

const HALVES = twiceMonthlyCadence(1, 16, CREATED);

const twiceMonthly = (amount: number): Amount => ({
  amount,
  cadence: HALVES,
  cap: 0,
});

const capped = (cap: number): Scenario => ({
  ...monthly,
  changes: [["2027-02-10", { amount: 300, cap }]],
});

describe("computeLedgerGoalFunding — a cap lowered after carried-over money was spent (#1398)", () => {
  it.each([
    ["at once", [["2027-02-14", 1000]]],
    [
      "in two parts",
      [
        ["2027-02-14", 60],
        ["2027-02-15", 940],
      ],
    ],
    ["on the day of the change", [["2027-02-10", 1000]]],
  ] as const)(
    "carries over only the cap when money comes in %s",
    (_, deposits) => {
      const { carriedOver, left } = figuresOn("2027-02-15", {
        ...capped(100),
        deposits,
      });
      expect({ carriedOver, left }).toEqual({ carriedOver: 100, left: 200 });
    },
  );

  it("moves nothing until then", () => {
    expect(figuresOn("2027-02-10", capped(100))).toMatchObject({
      held: 100,
      left: 100,
      rent: 0,
    });
  });

  it.each([
    ["all of it and $50 more", 650, -50],
    ["$50 more than the month's amount", 350, 100],
    ["down to less than the cap", 550, 50],
  ])("leaves what the cap allows a Budget that spent %s", (_, spent, left) => {
    const figures = figuresOn("2027-02-14", {
      ...capped(100),
      deposits: [["2027-02-14", 1000]],
      spending: [["2027-02-03", spent]],
    });
    expect(figures.left).toBe(left);
  });

  // Each comes after the cap took $200 that was already spent.
  it.each<[string, Scenario["changes"], number, number]>([
    [
      "the cap is removed and the amount lowered",
      [
        ["2027-02-11", { amount: 300 }],
        ["2027-02-12", { amount: 290 }],
      ],
      190,
      100,
    ],
    [
      "the cap is lowered again and then the amount",
      [
        ["2027-02-11", { amount: 300, cap: 0 }],
        ["2027-02-12", { amount: 290, cap: 0 }],
      ],
      90,
      0,
    ],
    [
      "the repeat changes and the cap is removed",
      [
        ["2027-02-11", { amount: 300, cadence: HALVES, cap: 100 }],
        ["2027-02-12", { amount: 300, cadence: HALVES }],
      ],
      400,
      100,
    ],
    [
      "the amount is lowered and put back without a cap",
      [
        ["2027-02-11", { amount: 100, cap: 100 }],
        ["2027-02-12", { amount: 300 }],
      ],
      200,
      100,
    ],
  ])("brings nothing back when %s", (_, changes = [], left, carriedOver) => {
    const figures = figuresOn("2027-02-14", {
      ...monthly,
      changes: [["2027-02-10", { amount: 300, cap: 100 }], ...changes],
      deposits: [["2027-02-14", 5000]],
    });
    expect(figures).toMatchObject({ carriedOver, left });
  });

  it.each<[string, Amount, number]>([
    ["on the same day", { amount: 100, cap: 100 }, 0],
    ["a day later", { amount: 300, cap: 100 }, -100],
  ])(
    "settles at the amount of the day, when it is lowered %s",
    (_, cappedAt, left) => {
      const figures = figuresOn("2027-02-14", {
        ...monthly,
        changes: [
          ["2027-02-10", cappedAt],
          ["2027-02-11", { amount: 100, cap: 100 }],
        ],
        deposits: [["2027-02-14", 1000]],
        spending: [["2027-02-03", 400]],
      });
      expect(figures.left).toBe(left);
    },
  );

  it("doesn't bring back spending from after the cap when the amount is lowered", () => {
    // The cap's $100 and February's $300 cover all but $1 of the $400.
    const figures = figuresOn("2027-02-14", {
      ...monthly,
      changes: [
        ["2027-02-10", { amount: 300, cap: 100 }],
        ["2027-02-12", { amount: 299, cap: 100 }],
      ],
      deposits: [["2027-02-14", 5000]],
      spending: [
        ["2027-02-03", 200],
        ["2027-02-11", 200],
      ],
    });
    expect(figures.left).toBe(-1);
  });

  it("holds for a deposit after the amount, the repeat and the cap changed", () => {
    // Monthly from February 11. It carried $195.15 into March and spent $90.
    const { carriedOver, left } = figuresOn("2027-03-26", {
      changes: [
        ["2027-02-11", { amount: 150 }],
        ["2027-03-09", { amount: 190, cap: 50 }],
      ],
      deposits: [["2027-03-23", 250]],
      first: { amount: 60, cadence: weeksCadence(2, "2026-12-30", CREATED) },
      spending: [["2027-03-03", 90]],
    });
    expect({ carriedOver, left }).toEqual({ carriedOver: 50, left: 150 });
  });

  // Weekly from January 4.
  const weekly = (amount: number, cap?: number): Amount => ({
    amount,
    cadence: weeksCadence(1, CREATED, CREATED),
    cap,
  });

  const fridays = (amount: number, cap?: number): Amount => ({
    amount,
    cadence: weeksCadence(1, "2027-01-01", CREATED),
    cap,
  });

  it("holds for a Budget that repeats weekly", () => {
    // It has nothing for the weeks after the first, whose $100 is carried over
    // and $80 of it spent.
    const { carriedOver, left } = figuresOn("2027-01-13", {
      changes: [["2027-01-13", weekly(100, 30)]],
      deposits: [["2027-01-13", 1000]],
      first: weekly(100),
      opensWith: 100,
      spending: [["2027-01-12", 80]],
    });
    expect({ carriedOver, left }).toEqual({ carriedOver: 30, left: 50 });
  });

  it("doesn't count as paying for a raise", () => {
    // Later weeks fill to $101: the old $100, and the $1 that came in.
    const figures = figuresOn("2027-01-25", {
      changes: [["2027-01-13", weekly(140, 0)]],
      deposits: [["2027-01-14", 1]],
      first: weekly(100),
      spending: [["2027-01-12", 140]],
    });
    expect(figures.left).toBe(101);
  });

  it.each([
    ["2027-02-05", 869.63],
    ["2027-03-01", 0],
  ] as const)(
    "counts a raise as paid once the month needs nothing more, on %s",
    (day, ahead) => {
      const figures = figuresOn(day, {
        changes: [["2027-02-03", weekly(200, 0)]],
        deposits: [["2027-02-05", 5000]],
        first: weekly(100),
        spending: [["2027-02-02", 180]],
      });
      expect(figures.ahead).toBe(ahead);
    },
  );

  it("doesn't hold back a raise paid after it was closed and reopened", () => {
    // Closing took its money, so the $10 settled is no longer in the week.
    const figures = figuresOn("2027-03-01", {
      changes: [
        ["2027-02-23", weekly(200, 100)],
        ["2027-02-26", weekly(300, 100)],
      ],
      closed: { closedAt: "2027-02-24", reopenedAt: "2027-02-25" },
      deposits: [["2027-02-27", 500]],
      first: weekly(200),
      opensWith: 200,
      spending: [["2027-02-22", 110]],
    });
    expect(figures.left).toBe(390);
  });

  it("counts a raise as paid by the deposit that fills the month's last week", () => {
    const figures = figuresOn("2027-03-07", {
      changes: [["2027-02-27", fridays(560, 50)]],
      deposits: [
        ["2027-01-13", 400],
        ["2027-02-28", 790],
      ],
      first: fridays(280),
      opensWith: 280,
      spending: [["2027-02-26", 230]],
    });
    expect(figures.left).toBe(610);
  });

  // Carried-over money paid for the $150 the period spent, and the $150 left
  // over fills the rest of it.
  it.each([
    ["it turns monthly", { amount: 300, cap: 0 }, 150],
    ["its amount is lowered to $200", twiceMonthly(200), 50],
  ])("keeps the period's own money when %s", (_, next, left) => {
    const figures = figuresOn("2027-01-28", {
      changes: [
        ["2027-01-27", twiceMonthly(300)],
        ["2027-01-28", next],
      ],
      first: { ...twiceMonthly(300), cap: undefined },
      opensWith: 300,
      spending: [["2027-01-26", 150]],
    });
    expect(figures.left).toBe(left);
  });
});
