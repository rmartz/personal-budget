import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const DAY = "2026-03-10";
const at = (time: string) => new Date(`${DAY}T${time}:00.000Z`);

/** A budget created on `DAY`, asking to open with `openingAmount`. */
function makeBudget(
  openingAmount: number,
  overrides: Parameters<typeof makeGoal>[0] = {},
) {
  return makeGoal({
    id: "fuel",
    priority: 2,
    targetAmount: 300,
    monthlyAmount: 60,
    refills: true,
    openingAmount,
    createdAt: DAY,
    ...overrides,
  });
}

// What the ledger held before the budget, with no goal to take it.
const savedEarlier = (amount: number) => makeDeposit("2026-03-01", amount);

describe("computeLedgerGoalFunding — a record's opening amount (#1068)", () => {
  it("gives a new budget its opening amount from free money", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500)],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { fuel: 60 },
      unassigned: 440,
    });
  });

  it("reports what it opened with", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500)],
    );
    expect(opened).toEqual({ fuel: 60 });
  });

  it("gives only the free money there is when it is less", () => {
    const { funded } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(40)],
    );
    expect(funded).toEqual({ fuel: 40 });
  });

  it("gives nothing when the ledger has no free money", () => {
    // The roof took the whole deposit.
    const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 1000 });
    const { opened } = computeLedgerGoalFunding(
      [roof, makeBudget(60)],
      [savedEarlier(200)],
    );
    expect(opened).toEqual({});
  });

  it("never takes on a negative ledger balance", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [makeExpense("2026-03-01", 25)],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { fuel: 0 },
      unassigned: -25,
    });
  });

  it("never takes what other goals hold", () => {
    const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 150 });
    // The roof holds $150 of the $200; $50 is free.
    const { funded } = computeLedgerGoalFunding(
      [roof, makeBudget(60)],
      [savedEarlier(200)],
    );
    expect(funded).toEqual({ roof: 150, fuel: 50 });
  });

  it("never takes what a goal owes", () => {
    // $200 came in before the roof; the roof then spent $50 it didn't have.
    const roof = makeGoal({
      id: "roof",
      priority: 1,
      targetAmount: 1000,
      createdAt: "2026-03-05",
    });
    const { funded } = computeLedgerGoalFunding(
      [roof, makeBudget(200)],
      [savedEarlier(200), makeGoalPurchase("roof", "2026-03-05", 50)],
    );
    expect(funded["fuel"]).toBe(150);
  });

  it("never fills it past its cap", () => {
    const { funded } = computeLedgerGoalFunding(
      [makeBudget(100, { targetAmount: 60 })],
      [savedEarlier(500)],
    );
    expect(funded).toEqual({ fuel: 60 });
  });

  it("doesn't count towards the month's collection", () => {
    // It still collects its $60 for April from a later March deposit.
    const { collected } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500), makeDeposit("2026-03-12", 100)],
    );
    expect(collected).toEqual({ fuel: [{ amount: 60, month: "2026-03" }] });
  });

  it("holds its opening and its collection together", () => {
    const { funded } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500), makeDeposit("2026-03-12", 100)],
    );
    expect(funded).toEqual({ fuel: 120 });
  });

  it("is never counted as a deposit for goal ETAs", () => {
    const { budgetInflows, inflows } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(500)],
    );
    // Only the deposit counts, on its own day.
    expect({ budgetInflows, inflows }).toEqual({
      budgetInflows: [],
      inflows: [{ amount: 500, date: "2026-03-01" }],
    });
  });

  // A budget created at 10:00 between a $40 and a $100 deposit.
  const between = () =>
    computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("10:00").toISOString() })],
      [
        makeDeposit(DAY, 40, { createdAt: at("09:00") }),
        makeDeposit(DAY, 100, { createdAt: at("11:00") }),
      ],
    );

  it("draws on deposits recorded before it that day, not after", () => {
    expect(between().opened).toEqual({ fuel: 40 });
  });

  it("collects its next month from a deposit recorded after it that day", () => {
    // $40 opening, then $60 collected for next month.
    expect(between().funded).toEqual({ fuel: 100 });
  });

  it("opens at the start of its day when it was saved with no time", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60)],
      [savedEarlier(10), makeDeposit(DAY, 100)],
    );
    expect(opened).toEqual({ fuel: 10 });
  });

  it("takes nothing for a record saved without an opening amount", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60, { openingAmount: undefined })],
      [savedEarlier(500)],
    );
    expect(opened).toEqual({});
  });

  it("keeps its opening when spending recorded after it that day eats into free money", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("09:00").toISOString() })],
      [savedEarlier(100), makeExpense(DAY, 80, { createdAt: at("10:00") })],
    );
    expect(opened).toEqual({ fuel: 60 });
  });

  it("takes spending recorded after it from unassigned money, below zero if need be", () => {
    const { unassigned } = computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("09:00").toISOString() })],
      [savedEarlier(100), makeExpense(DAY, 80, { createdAt: at("10:00") })],
    );
    expect(unassigned).toBe(-40);
  });

  it("never owes for spending its opening when later spending eats into free money", () => {
    const { owed } = computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("09:00").toISOString() })],
      [
        savedEarlier(100),
        makeExpense(DAY, 60, { createdAt: at("09:30"), goalId: "fuel" }),
        makeExpense(DAY, 80, { createdAt: at("10:00") }),
      ],
    );
    expect(owed).toEqual({});
  });

  it("never opens from a deposit recorded after it to cover spending before it", () => {
    const { opened } = computeLedgerGoalFunding(
      [makeBudget(60, { createdAtTime: at("10:00").toISOString() })],
      [
        savedEarlier(100),
        makeExpense(DAY, 80, { createdAt: at("09:00") }),
        makeDeposit(DAY, 100, { createdAt: at("11:00") }),
      ],
    );
    expect(opened).toEqual({ fuel: 20 });
  });

  it("never takes what a goal spent earlier that day beyond its funding", () => {
    // The roof spent $150 it didn't have before the budget was created.
    const roof = makeGoal({
      id: "roof",
      priority: 1,
      targetAmount: 1000,
      createdAt: "2026-03-05",
    });
    const { opened } = computeLedgerGoalFunding(
      [roof, makeBudget(200, { createdAtTime: at("10:00").toISOString() })],
      [
        savedEarlier(200),
        makeExpense(DAY, 150, { createdAt: at("09:00"), goalId: "roof" }),
      ],
    );
    expect(opened).toEqual({ fuel: 50 });
  });

  it("leaves held money for the goals once an earmark repays what it covered", () => {
    const roof = makeGoal({
      id: "roof",
      priority: 1,
      targetAmount: 1000,
      createdAt: "2026-03-05",
    });
    // The roof overspent by $50, then a $30 deposit was held for it; a $50
    // earmark repays it on the day the budget is created.
    const { opened } = computeLedgerGoalFunding(
      [roof, makeBudget(100)],
      [
        makeGoalPurchase("roof", "2026-03-05", 50),
        makeDeposit("2026-03-06", 30),
        makeDeposit(DAY, 50, { goalId: "roof" }),
      ],
    );
    expect(opened).toEqual({});
  });

  // A roof goal from before the budget's day.
  const roof = () =>
    makeGoal({
      id: "roof",
      priority: 1,
      targetAmount: 1000,
      createdAt: "2026-03-05",
    });

  it("leaves how goals share its day alone when it opens with nothing", () => {
    // The roof took the 09:00 deposit, so the budget opens with nothing;
    // the day still nets to $20 for the roof.
    const { funded, unassigned } = computeLedgerGoalFunding(
      [roof(), makeBudget(60, { createdAtTime: at("10:00").toISOString() })],
      [
        makeDeposit(DAY, 100, { createdAt: at("09:00") }),
        makeExpense(DAY, 80, { createdAt: at("11:00") }),
      ],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { fuel: 0, roof: 20 },
      unassigned: 0,
    });
  });

  it("never grows from an earmark recorded after it", () => {
    // The roof spent $150 it didn't have; a later earmark repays it.
    const { opened } = computeLedgerGoalFunding(
      [roof(), makeBudget(200, { createdAtTime: at("10:00").toISOString() })],
      [
        savedEarlier(200),
        makeExpense(DAY, 150, { createdAt: at("09:00"), goalId: "roof" }),
        makeDeposit(DAY, 150, { createdAt: at("11:00"), goalId: "roof" }),
      ],
    );
    expect(opened).toEqual({ fuel: 50 });
  });
});
