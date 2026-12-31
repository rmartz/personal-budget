import { describe, expect, it } from "vitest";

import { weeksCadence } from "@/lib/budgets/budget-repeat";
import { emptyPeriods, laterCents } from "@/lib/budgets/period-money";
import { fillLater } from "@/lib/budgets/period-money-fill";
import type { CalendarDay } from "@/lib/dates";
import {
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

describe("computeLedgerGoalFunding — lowered to a few cents (#1376)", () => {
  const THURSDAYS = weeksCadence(1, "2026-12-31", CREATED);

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

  it("reaches the next period of one that repeats less than yearly", () => {
    const rare = { anchorOn: "2027-01-01", every: 24, unit: "month" } as const;
    const money = emptyPeriods(rare, 120_000, CREATED, 0);
    fillLater(money, CREATED, 20_000);
    expect([...money.later]).toEqual([["2029-01-01", 20_000]]);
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

  it("moves no more than a week's amount at a time to other days", () => {
    const { left } = figuresOn("2027-03-28", {
      changes: [
        ["2027-01-22", { amount: 4.5, cadence: THURSDAYS, cap: 0 }],
        [
          "2027-03-27",
          {
            amount: 4.5,
            cadence: weeksCadence(1, "2027-03-21", "2027-03-27"),
            cap: 0,
          },
        ],
      ],
      first: { amount: 320, cadence: THURSDAYS, cap: 0 },
      spending: [["2027-01-06", 1600]],
    });
    expect(left).toBe(-275);
  });
});
