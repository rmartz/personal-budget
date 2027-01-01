import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import {
  type Amount,
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

// $25 a month and nothing spent: in March it has $75, $50 of it carried over.
const parking: Scenario = {
  deposits: [
    ["2027-02-02", 25],
    ["2027-03-02", 25],
  ],
  first: { amount: 25 },
};

const cappedOn = (day: string, cap: number): Scenario => ({
  ...parking,
  changes: [[day, { amount: 25, cap }]],
});

describe("computeLedgerGoalFunding — a lower carryover cap (#1398)", () => {
  it("takes nothing the day it is lowered", () => {
    expect(figuresOn("2027-03-31", cappedOn("2027-03-31", 50))).toEqual(
      figuresOn("2027-03-31", parking),
    );
  });

  it("gives back what is past it when the next month begins", () => {
    const lowered = cappedOn("2027-03-31", 50);
    expect(figuresOn("2027-03-31", lowered).left).toBe(75);
    // April's own $25 comes with a deposit.
    expect(figuresOn("2027-04-01", lowered)).toMatchObject({
      carriedOver: 50,
      left: 50,
      rent: 25,
    });
    expect(
      figuresOn("2027-04-02", {
        ...lowered,
        deposits: [...(lowered.deposits ?? []), ["2027-04-02", 25]],
      }).left,
    ).toBe(75);
  });

  it("gives back only what is still unspent by then", () => {
    const spending = [["2027-03-31", 15]] as const;
    expect(
      figuresOn("2027-04-01", { ...cappedOn("2027-03-30", 50), spending }),
    ).toMatchObject({ carriedOver: 50, left: 50, rent: 10 });
  });

  it("carries nothing over from the next month with a $0 cap", () => {
    const none = cappedOn("2027-03-10", 0);
    expect(figuresOn("2027-03-31", none).left).toBe(75);
    expect(figuresOn("2027-04-01", none)).toMatchObject({
      carriedOver: 0,
      left: 0,
    });
  });

  it("waits a whole month when lowered on the 1st", () => {
    const lowered = cappedOn("2027-03-01", 0);
    expect(figuresOn("2027-03-31", lowered).left).toBe(75);
    expect(figuresOn("2027-04-01", lowered).left).toBe(0);
  });

  it("changes nothing when it is put back in the same month", () => {
    const back: Scenario = {
      ...parking,
      changes: [
        ["2027-03-10", { amount: 25, cap: 0 }],
        ["2027-03-11", { amount: 25 }],
      ],
    };
    expect(figuresOn("2027-04-01", back)).toEqual(
      figuresOn("2027-04-01", parking),
    );
  });

  it("keeps what is carried over when the amount is lowered later", () => {
    const lowered: Scenario = {
      ...parking,
      changes: [
        ["2027-03-10", { amount: 25, cap: 0 }],
        ["2027-03-25", { amount: 10, cap: 0 }],
      ],
    };
    expect(figuresOn("2027-03-25", lowered)).toMatchObject({
      carriedOver: 50,
      left: 75,
    });
    expect(figuresOn("2027-04-01", lowered).carriedOver).toBe(0);
  });

  it("applies once a move to other days begins a week", () => {
    const mondays = weeksCadence(1, CREATED, CREATED);
    const thursdays = weeksCadence(1, "2027-01-14", "2027-01-15");
    const moved: Scenario = {
      changes: [
        ["2027-01-12", { amount: 100, cadence: mondays, cap: 0 }],
        ["2027-01-15", { amount: 100, cadence: thursdays, cap: 0 }],
      ],
      first: { amount: 100, cadence: mondays },
    };
    const unmoved = { ...moved, changes: moved.changes?.slice(0, 1) };
    expect(figuresOn("2027-01-14", unmoved).carriedOver).toBe(100);
    expect(figuresOn("2027-01-15", moved)).toMatchObject({
      carriedOver: 0,
      left: 100,
    });
  });

  it("waits for the next period when how it repeats changes", () => {
    const changed: Scenario = {
      changes: [
        [
          "2027-03-10",
          {
            amount: 25,
            cadence: weeksCadence(1, "2027-03-08", "2027-03-10"),
            cap: 0,
          },
        ],
      ],
      first: { amount: 25 },
    };
    const { left } = figuresOn("2027-03-09", { ...changed, changes: [] });
    expect(figuresOn("2027-03-14", changed).left).toBe(left);
    expect(figuresOn("2027-03-15", changed)).toMatchObject({
      carriedOver: 0,
      left: 25,
    });
  });

  it("lets a deposit bring back money spent before the cap was lowered", () => {
    // $300 carried into February, $200 of it spent before the deposit.
    const spent: Scenario = {
      changes: [["2027-02-10", { amount: 300, cap: 100 }]],
      deposits: [["2027-02-14", 1100]],
      first: { amount: 300 },
      spending: [["2027-02-03", 200]],
    };
    expect(figuresOn("2027-02-14", spent)).toMatchObject({
      carriedOver: 300,
      left: 400,
    });
    // March has its own $300, and $100 of the $400.
    expect(figuresOn("2027-03-01", spent)).toMatchObject({
      carriedOver: 100,
      left: 400,
    });
  });

  // Each has $100 a period from January 4, and spends nothing in the first.
  it.each<[string, Amount["cadence"], string, string]>([
    ["weekly", weeksCadence(1, CREATED, CREATED), "2027-01-17", "2027-01-18"],
    [
      "every 2 weeks",
      weeksCadence(2, CREATED, CREATED),
      "2027-01-31",
      "2027-02-01",
    ],
    [
      "twice a month",
      twiceMonthlyCadence(4, 19, CREATED),
      "2027-02-03",
      "2027-02-04",
    ],
  ])(
    "applies from the next period for a Budget that repeats %s",
    (_, cadence, last, next) => {
      const lowered = (cap: number): Scenario => ({
        changes: [[last, { amount: 100, cadence, cap }]],
        deposits: [["2027-01-05", 1000]],
        first: { amount: 100, cadence },
      });
      for (const cap of [50, 0]) {
        expect(figuresOn(last, lowered(cap))).toMatchObject({
          carriedOver: 100,
          left: 200,
        });
        expect(figuresOn(next, lowered(cap))).toMatchObject({
          carriedOver: cap,
          left: 100 + cap,
        });
      }
    },
  );
});
