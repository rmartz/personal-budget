import { describe, expect, it } from "vitest";

import { computeBudgetFigures } from "@/lib/budgets/budget-figures";
import { withGoalFunding } from "@/lib/funded-savings-goals";
import { ledgerEventDays } from "@/lib/goal-ledger-events";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

// $300 a month with a $100 carryover cap, created on December 15 with
// nothing free to open with, funded by a $1,000 deposit on January 1.
const groceries = makeGoal({
  createdAt: "2026-12-15",
  id: "groceries",
  monthlyAmount: 300,
  priority: 2,
  refills: true,
  targetAmount: 100,
});
const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 10_000 });
const deposits = [makeDeposit("2027-01-01", 1000)];

describe("computeLedgerGoalFunding — a carryover cap when a month turns (#1156)", () => {
  it("gives the goals what passes the cap on the 1st, with no transaction that month", () => {
    // January's $300 goes unspent: $100 carries over beside February's
    // $300, and the other $200 goes to the roof on February 1.
    const { funded } = computeLedgerGoalFunding(
      [groceries, roof],
      deposits,
      undefined,
      "2027-02",
    );
    expect(funded).toEqual({ groceries: 400, roof: 600 });
  });

  it("carries over no more than the cap, beside the month's allowance", () => {
    const { collected, funded } = computeLedgerGoalFunding(
      [groceries, roof],
      deposits,
      undefined,
      "2027-02",
    );
    const figures = computeBudgetFigures(
      {
        collected: collected["groceries"],
        fundedAmount: funded["groceries"] ?? 0,
        monthlyAmount: 300,
        targetAmount: 100,
      },
      0,
      "2027-02",
      0,
    );
    expect(figures).toMatchObject({
      availableAmount: 400,
      carriedOverLeftAmount: 100,
    });
  });

  it("replays only through the last event day without a month", () => {
    const { funded } = computeLedgerGoalFunding([groceries, roof], deposits);
    expect(funded["groceries"]).toBe(600);
  });
});

describe("ledgerEventDays — month starts (#1156)", () => {
  it("adds no month starts without a budget that has a monthly amount", () => {
    const days = ledgerEventDays([roof], deposits, "2027-03");
    expect(days.map((day) => day.date)).toEqual(["2027-01-01"]);
  });
});

describe("withGoalFunding — a carryover cap and next month's paycheck entered early (#1156)", () => {
  // February's paycheck, recorded in January and dated February 1.
  const early = [...deposits, makeDeposit("2027-02-01", 1000)];
  const fundedOf = (postedThrough: string) =>
    withGoalFunding([groceries, roof], early, postedThrough).map(
      (goal) => goal.fundedAmount,
    );

  it("keeps this month's whole allowance until the paycheck's month comes", () => {
    // Viewed on January 20: January's $300 and February's $300, none cut.
    expect(fundedOf("2027-01-20")).toEqual([600, 400]);
  });

  it("carries over no more than the cap once the paycheck's month comes", () => {
    // On February 1, $100 of January's carries over beside February's $300,
    // the paycheck collects March's $300, and the rest goes to the roof.
    expect(fundedOf("2027-02-01")).toEqual([700, 1300]);
  });

  it("gives the goals what passes the cap on the 1st, with no transaction that month", () => {
    // Without the paycheck: viewed on February 3, $200 of January's went on.
    const [budget, goal] = withGoalFunding(
      [groceries, roof],
      deposits,
      "2027-02-03",
    );
    expect([budget?.fundedAmount, goal?.fundedAmount]).toEqual([400, 600]);
  });
});
