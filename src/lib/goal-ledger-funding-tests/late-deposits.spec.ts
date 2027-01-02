import { describe, expect, it } from "vitest";

import { twiceMonthlyCadence, weeksCadence } from "@/lib/budgets/budget-repeat";
import type { CalendarDay } from "@/lib/dates";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  type Amount,
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

const MONDAYS = weeksCadence(1, CREATED, CREATED);

/** Weekly from Monday, January 4. */
const weekly = (amount: number, cap?: number): Amount => ({
  amount,
  cadence: MONDAYS,
  cap,
});

/** $100 a week that opens with only $30, and is paid in its second week. */
const short: Scenario = {
  deposits: [["2027-01-12", 2000]],
  first: weekly(100),
  opensWith: 30,
};

describe("computeLedgerGoalFunding — a deposit after a period ended short (#1453)", () => {
  it.each([
    ["nothing", 0, 130],
    ["its $100", 100, 30],
  ])("fills only the current week after %s was spent", (_, spent, left) => {
    const scenario: Scenario = {
      ...short,
      spending: spent > 0 ? [["2027-01-05", spent]] : [],
    };
    expect(figuresOn("2027-01-12", scenario).left).toBe(left);
  });

  it.each([
    ["no deposit", []],
    ["a late deposit", short.deposits],
  ])("carried the same $30 into the week with %s", (_, deposits) => {
    const scenario: Scenario = { ...short, deposits };
    expect(figuresOn("2027-01-12", scenario).carriedIn).toBe(30);
  });

  it.each([
    [0, 100],
    [10, 110],
    [50, 130],
  ])("carries over what it had, up to a $%i cap", (cap, left) => {
    const capped: Scenario = { ...short, first: weekly(100, cap) };
    expect(figuresOn("2027-01-12", capped).left).toBe(left);
  });

  it.each([
    ["every 2 weeks", weeksCadence(2, CREATED, CREATED)],
    ["twice a month", twiceMonthlyCadence(4, 18, CREATED)],
  ])("fills only the current period %s", (_, cadence) => {
    const { left } = figuresOn("2027-01-19", {
      deposits: [["2027-01-19", 2000]],
      first: { amount: 200, cadence },
      opensWith: 50,
    });
    expect(left).toBe(250);
  });

  it.each<CalendarDay>(["2027-01-05", "2027-01-07", "2027-01-10"])(
    "fills all of a week still running on %s",
    (paidOn) => {
      const { left } = figuresOn("2027-01-10", {
        ...short,
        deposits: [[paidOn, 2000]],
        spending: [["2027-01-05", 60]],
      });
      expect(left).toBe(40);
    },
  );

  it("fills a week still running from last month, and none before it", () => {
    // The $482.16 it opened with is unspent. The week runs March 29 - April 4.
    const { left } = figuresOn("2027-04-02", {
      deposits: [["2027-04-02", 3000]],
      first: weekly(100),
    });
    expect(left).toBe(582.16);
  });

  it("leaves what it no longer takes to the next Budget", () => {
    // Three weeks at $100 and the $82.16 buffer, then all of rent's $500.
    const { held, rent } = figuresOn("2027-01-12", {
      ...short,
      deposits: [["2027-01-12", 882.16]],
    });
    expect({ held, rent }).toEqual({ held: 412.16, rent: 500 });
  });

  it("doesn't ask again for the short week", () => {
    const paidAgain: Scenario = {
      ...short,
      deposits: [
        ["2027-01-12", 2000],
        ["2027-01-20", 500],
      ],
    };
    // January's $412.16, and February's usual $434.82, from the first one.
    expect(figuresOn("2027-01-20", paidAgain).held).toBe(846.98);
  });

  it("fills only the current week with money another record gives back", () => {
    const budget = makeGoal({
      cadence: MONDAYS,
      createdAt: CREATED,
      id: "groceries",
      openingAmount: 482.16,
      periodAmount: 100,
      refills: true,
    });
    delete budget.targetAmount;
    const trip = makeGoal({
      closedAt: "2027-01-12",
      createdAt: "2027-01-03",
      id: "trip",
      openingAmount: 1000,
      priority: 2,
      targetAmount: 1000,
    });
    const { periods } = computeLedgerGoalFunding(
      [budget, trip],
      [makeDeposit("2027-01-03", 1000), makeDeposit(CREATED, 30)],
      undefined,
      "2027-01",
      "2027-01-12",
    );
    expect(periods["groceries"]?.availableAmount).toBe(130);
  });
});

describe("computeLedgerGoalFunding — a deposit after overspending (#1453)", () => {
  /** What $50 a week has left in each of its first four weeks. */
  const leftEachWeek = (spent: number, deposits: Scenario["deposits"]) =>
    (["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26"] as const).map(
      (day) =>
        figuresOn(day, {
          deposits,
          first: weekly(50),
          spending: [["2027-01-05", spent]],
        }).left,
    );

  it.each([
    ["part of the next week", 80, [-30, 20, 70, 120]],
    ["more than the next week", 130, [-80, -30, 20, 70]],
  ])("never makes up spending ahead of %s", (_, spent, expected) => {
    const withDeposit = leftEachWeek(spent, [["2027-01-12", 2000]]);
    expect(withDeposit).toEqual(expected);
  });
});
