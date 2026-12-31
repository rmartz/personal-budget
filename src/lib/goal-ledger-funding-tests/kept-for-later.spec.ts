import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import { emptyPeriods, laterCents } from "@/lib/budgets/period-money";
import { fillLater } from "@/lib/budgets/period-money-fill";
import type { CalendarDay } from "@/lib/dates";
import {
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

describe("computeLedgerGoalFunding — lowered to a few cents (#1376)", () => {
  /** Overspent past what it holds, so it can give nothing back. */
  const paused: Scenario = {
    changes: [["2027-01-12", { amount: 0.01 }]],
    // $500 of it fills January for "rent".
    deposits: [["2027-01-06", 1460]],
    first: { amount: 960 },
    spending: [["2027-01-08", 1920]],
  };

  it.each<[CalendarDay, number]>([
    ["2027-01-12", -960],
    ["2027-05-01", -959.96],
    ["2029-01-01", -959.76],
  ])("gives each month its cent through %s", (day, left) => {
    expect(figuresOn(day, paused)).toMatchObject({ held: 0, left });
  });

  it("gives nothing more at once when it is raised again", () => {
    const changes = [
      ...(paused.changes ?? []),
      ["2027-07-01", { amount: 100 }] as const,
    ];
    expect(figuresOn("2027-12-31", { ...paused, changes }).left).toBe(-959.89);
  });

  it("keeps money for no more than 12 months of periods", () => {
    const monthly = {
      anchorOn: "2000-01-01",
      every: 1,
      unit: "month",
    } as const;
    const money = emptyPeriods(monthly, 1, CREATED, 0);
    fillLater(money, CREATED, 96_000);
    expect(money.later.size).toBe(12);
    expect(laterCents(money)).toBe(96_000);
  });

  it("catches up month by month, while deposits go to other records", () => {
    const lowered: Scenario = {
      changes: [["2027-01-12", { amount: 100 }]],
      deposits: [
        ["2027-01-06", 900],
        ["2027-02-02", 1000],
      ],
      first: { amount: 400 },
      spending: [["2027-01-08", 900]],
    };
    expect(figuresOn("2027-01-12", lowered).left).toBe(-500);
    expect(figuresOn("2027-05-01", lowered).left).toBe(-100);
  });
});

describe("computeLedgerGoalFunding — a deposit after a change (#1376)", () => {
  it("pays what earlier spending took before a new repeat", () => {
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
    expect(left).toBe(0);
  });

  it("fills weeks that ended only up to a lower amount", () => {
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
    expect(left).toBe(633.92);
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
