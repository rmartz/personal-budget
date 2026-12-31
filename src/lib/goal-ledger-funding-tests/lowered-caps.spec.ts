import { describe, expect, it } from "vitest";

import { weeksCadence } from "@/lib/budgets/budget-repeat";
import {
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

  it("holds for a deposit after the amount, the repeat and the cap changed", () => {
    // What it carried over was $140, and $90 of that was spent: it keeps $50.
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
});
