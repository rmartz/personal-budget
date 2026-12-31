import { describe, expect, it } from "vitest";

import { weeksCadence } from "@/lib/budgets/budget-repeat";
import {
  type Amount,
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

const MONDAYS = weeksCadence(1, CREATED, CREATED);

/** Weekly from Monday, January 4, opening with the $482.16 of $100 a week. */
const weekly = (amount: number, cap?: number): Amount => ({
  amount,
  cadence: MONDAYS,
  cap,
});

describe("computeLedgerGoalFunding — raises that aren't paid for (#1376)", () => {
  it.each([200, 1000])(
    "keeps next month's money when a raise to $%i is undone",
    (amount) => {
      const deposits: Scenario["deposits"] = [["2027-01-04", 1000]];
      const undone = figuresOn("2027-01-14", {
        changes: [
          ["2027-01-13", weekly(amount)],
          ["2027-01-14", weekly(100)],
        ],
        deposits,
        first: weekly(100),
      });
      const { ahead, held, left } = figuresOn("2027-01-14", {
        deposits,
        first: weekly(100),
      });
      expect(undone).toMatchObject({ ahead, held, left });
    },
  );

  it.each([
    ["nothing", [], 100],
    ["$1", [["2027-01-06", 1]], 101],
    ["the whole $40", [["2027-01-06", 40]], 140],
  ] as const)(
    "lets its own leftover pay none of a raise after a deposit of %s",
    (_, deposits, left) => {
      const raised: Scenario = {
        changes: [["2027-01-05", weekly(140, 0)]],
        deposits,
        first: weekly(100, 0),
      };
      expect(figuresOn("2027-01-11", raised).left).toBe(left);
    },
  );
});

describe("computeLedgerGoalFunding — the carryover cap (#1376)", () => {
  it.each([
    [0, 0],
    [50, 50],
  ])(
    "lets a deposit after overspending carry over no more than a $%i cap",
    (cap, left) => {
      const { carriedOver, left: after } = figuresOn("2027-01-13", {
        deposits: [["2027-01-13", 1000]],
        first: weekly(100, cap),
        opensWith: 0,
        spending: [["2027-01-12", 100]],
      });
      expect({ after, carriedOver }).toEqual({ after: left, carriedOver: cap });
    },
  );

  it("keeps what is past a lower cap for its own next week", () => {
    // Its first two weeks were funded, and nothing after them.
    const capped: Scenario = {
      changes: [["2027-01-20", weekly(100, 20)]],
      first: weekly(100),
      opensWith: 200,
      spending: [["2027-01-19", 80]],
    };
    expect(figuresOn("2027-01-20", capped)).toMatchObject({
      carriedOver: 120,
      left: 120,
    });
    expect(figuresOn("2027-01-25", capped)).toMatchObject({
      carriedOver: 20,
      left: 120,
    });
  });

  it("counts nothing as carried over when it becomes monthly", () => {
    const { carriedOver, left } = figuresOn("2027-01-13", {
      changes: [["2027-01-13", { amount: 300, cap: 0 }]],
      first: weekly(100, 0),
      spending: [["2027-01-05", 70]],
    });
    expect({ carriedOver, left }).toEqual({ carriedOver: 0, left: 300 });
  });
});
