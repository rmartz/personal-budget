import { describe, expect, it } from "vitest";

import { weeksCadence } from "@/lib/budgets/budget-repeat";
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
    ["down to less than the cap", 550, 50],
  ])("takes nothing from a Budget that spent %s", (_, spent, left) => {
    const figures = figuresOn("2027-02-14", {
      ...capped(100),
      deposits: [["2027-02-14", 1000]],
      spending: [["2027-02-03", spent]],
    });
    expect(figures.left).toBe(left);
  });

  it.each([
    [400, 0],
    [250, 100],
  ])(
    "leaves the same when its amount is lowered a day later, after spending $%i",
    (spent, left) => {
      const figures = figuresOn("2027-02-14", {
        ...monthly,
        changes: [
          ["2027-02-10", { amount: 300, cap: 100 }],
          ["2027-02-11", { amount: 100, cap: 100 }],
        ],
        deposits: [["2027-02-14", 1000]],
        spending: [["2027-02-03", spent]],
      });
      expect(figures.left).toBe(left);
    },
  );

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

  // $100 a week from January 4, with nothing for the weeks after the first.
  const weekly = (amount: number, cap?: number): Amount => ({
    amount,
    cadence: weeksCadence(1, CREATED, CREATED),
    cap,
  });

  it("holds for a Budget that repeats weekly", () => {
    // The first week's $100 is carried over, and $80 of it spent.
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
    const figures = figuresOn("2027-01-25", {
      changes: [["2027-01-13", weekly(140, 0)]],
      deposits: [["2027-01-14", 1]],
      first: weekly(100),
      spending: [["2027-01-12", 140]],
    });
    expect(figures.left).toBe(100);
  });
});
