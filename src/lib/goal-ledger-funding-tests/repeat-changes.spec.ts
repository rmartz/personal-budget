import { describe, expect, it } from "vitest";

import { weeksCadence } from "@/lib/budgets/budget-repeat";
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
      ).toMatchObject({ held, left: 100 });
    },
  );

  it.each<[string, Amount, number, number]>([
    [
      "$200 every 2 weeks",
      { amount: 200, cadence: weeksCadence(2, "2027-01-18", "2027-01-20") },
      200,
      202.16,
    ],
    ["$100 a month", { amount: 100 }, 100, 100],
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
  it.each<[string, CalendarDay]>([
    ["before", "2027-04-01"],
    ["after", "2027-04-03"],
  ])(
    "fills last month's running week with a deposit just %s it",
    (_, paidOn) => {
      const { held, left } = figuresOn("2027-04-03", {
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
      expect({ held, left }).toEqual({ held: 900, left: 100 });
    },
  );
});
