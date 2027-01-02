import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import type { CalendarDay } from "@/lib/dates";
import {
  type Amount,
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

const MONDAYS = weeksCadence(1, CREATED, CREATED);

describe("computeLedgerGoalFunding — another repeat after spending ahead (#1376)", () => {
  it.each([
    ["$500", 500, 300],
    ["$700", 700, 100],
  ])(
    "keeps what a monthly Budget has left when it becomes weekly after %s in January",
    (_, spent, held) => {
      const monthly: Scenario = {
        // $500 fills January for "rent", then February gets its $400.
        deposits: [["2027-01-05", 900]],
        first: { amount: 400 },
        spending: [["2027-01-20", spent]],
      };
      const changesOn = "2027-02-03";
      const cadence = weeksCadence(1, "2027-02-01", changesOn);
      expect(figuresOn("2027-02-02", monthly).left).toBe(held);
      expect(
        figuresOn(changesOn, {
          ...monthly,
          changes: [[changesOn, { amount: 100, cadence }]],
        }),
      ).toMatchObject({ held, left: held });
    },
  );

  it.each<[string, Amount, number, number]>([
    [
      "$200 every 2 weeks",
      { amount: 200, cadence: weeksCadence(2, "2027-01-18", "2027-01-20") },
      200,
      202.16,
    ],
    ["$100 a month", { amount: 100 }, 100, 202.16],
  ])(
    "gives a weekly one that changes to %s its whole amount",
    (_, change, left, held) => {
      const weekly: Scenario = {
        first: { amount: 100, cadence: MONDAYS },
        spending: [
          ["2027-01-05", 100],
          ["2027-01-13", 180],
        ],
      };
      expect(figuresOn("2027-01-19", weekly).left).toBe(20);
      expect(
        figuresOn("2027-01-20", {
          ...weekly,
          changes: [["2027-01-20", change]],
        }),
      ).toMatchObject({ held, left });
    },
  );
});

describe("computeLedgerGoalFunding — a move just after a month began (#1376)", () => {
  // The $100 spent in the week the move ends comes off the new one, unless a
  // deposit filled that week while it ran.
  it.each<[string, CalendarDay, number]>([
    [
      "fills last month's running week with a deposit before it",
      "2027-04-01",
      100,
    ],
    ["leaves that week short with a deposit after it", "2027-04-03", 0],
  ])("%s", (_, paidOn, expected) => {
    const { left } = figuresOn("2027-04-03", {
      changes: [
        [
          "2027-04-02",
          {
            amount: 100,
            cadence: weeksCadence(1, "2027-04-02", "2027-04-02"),
          },
        ],
      ],
      deposits: [
        ["2027-02-01", 400],
        ["2027-03-01", 217.84],
        [paidOn, 1500],
      ],
      first: { amount: 100, cadence: MONDAYS },
      spending: [
        ["2027-01-06", 400],
        ["2027-02-03", 400],
        ["2027-03-03", 300],
        ["2027-03-30", 100],
      ],
    });
    expect(left).toBe(expected);
  });
});

describe("computeLedgerGoalFunding — a deposit after a change (#1376)", () => {
  it("takes earlier spending ahead off the new repeat's own money", () => {
    const { left } = figuresOn("2027-03-20", {
      changes: [
        ["2027-02-01", { amount: 70, cap: 0 }],
        [
          "2027-03-01",
          {
            amount: 110,
            cadence: twiceMonthlyCadence(10, 24, "2027-03-01"),
            cap: 0,
          },
        ],
      ],
      deposits: [
        ["2027-01-18", 450],
        ["2027-02-15", 50],
        ["2027-03-20", 850],
      ],
      first: { amount: 120, cap: 0 },
      spending: [["2027-02-06", 230]],
    });
    // $180 spent ahead in February, less the $110 of the period from March 10.
    expect(left).toBe(-70);
  });

  it("fills only the running week after a lower amount and a move", () => {
    const { left } = figuresOn("2027-02-27", {
      changes: [
        [
          "2027-02-15",
          { amount: 50, cadence: weeksCadence(1, CREATED, CREATED) },
        ],
        [
          "2027-02-22",
          { amount: 50, cadence: weeksCadence(1, "2027-02-17", "2027-02-22") },
        ],
      ],
      deposits: [["2027-02-27", 400]],
      first: { amount: 90, cadence: weeksCadence(1, CREATED, CREATED) },
    });
    // The $433.92 it opened with, and $50 for the week of February 24.
    expect(left).toBe(483.92);
  });

  it("counts no money as carried over in a week that a move begins full", () => {
    const { carriedOver, left } = figuresOn("2027-02-01", {
      changes: [
        [
          "2027-02-01",
          {
            amount: 140,
            cadence: weeksCadence(1, "2027-02-01", "2027-02-01"),
            cap: 50,
          },
        ],
      ],
      deposits: [["2027-01-29", 750]],
      first: {
        amount: 140,
        cadence: weeksCadence(1, "2026-12-30", CREATED),
        cap: 50,
      },
      spending: [["2027-01-29", 170]],
    });
    expect({ carriedOver, left }).toEqual({ carriedOver: 0, left: 140 });
  });
});
