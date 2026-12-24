import { describe, expect, it } from "vitest";

import { makeGoal } from "@/lib/goal-funding-tests/fixtures";
import { goalOwnEta, type GoalOwnEtaInput } from "@/lib/goal-own-eta";

// Mid-June 2026, local time.
const REFERENCE = new Date(2026, 5, 15);
const LAST_MONTH = [{ date: "2026-05-10", amount: 300 }];

function input(overrides: Partial<GoalOwnEtaInput>): GoalOwnEtaInput {
  const goal = makeGoal({ targetAmount: 900, fundedAmount: 0 });
  return {
    budgetInflows: [],
    goal,
    inflows: LAST_MONTH,
    ledgerGoals: [goal],
    monthlyAllocation: 300,
    referenceDate: REFERENCE,
    ...overrides,
  };
}

describe("goalOwnEta", () => {
  it("gives the month the goal's share fills what is left", () => {
    // $900 at $300 a month: three months from June.
    expect(goalOwnEta(input({}))).toEqual({
      kind: "eta",
      date: new Date(2026, 8, 1),
    });
  });

  it("shares the monthly amount by priority with the open goals", () => {
    const goal = makeGoal({ id: "a", priority: 2, targetAmount: 300 });
    const first = makeGoal({ id: "b", priority: 1, targetAmount: 900 });
    // A third of $300 a month for $300: three months.
    expect(goalOwnEta(input({ goal, ledgerGoals: [first, goal] }))).toEqual({
      kind: "eta",
      date: new Date(2026, 8, 1),
    });
  });

  it("leaves out goals already funded from the share", () => {
    const goal = makeGoal({ id: "a", priority: 2, targetAmount: 600 });
    const full = makeGoal({
      id: "b",
      priority: 1,
      targetAmount: 100,
      fundedAmount: 100,
    });
    expect(goalOwnEta(input({ goal, ledgerGoals: [full, goal] }))).toEqual({
      kind: "eta",
      date: new Date(2026, 7, 1),
    });
  });

  it("ranks a closed goal still owed ahead of the open goals", () => {
    const goal = makeGoal({ id: "a", priority: 1, targetAmount: 300 });
    const owed = makeGoal({
      closedAt: "2026-05-20",
      id: "b",
      owedAmount: 50,
      priority: 5,
    });
    // Second of two: a third of $300 a month for $300, three months.
    expect(goalOwnEta(input({ goal, ledgerGoals: [owed, goal] }))).toEqual({
      kind: "eta",
      date: new Date(2026, 8, 1),
    });
  });

  it("leaves out a closed goal that owes nothing", () => {
    const goal = makeGoal({ id: "a", priority: 2, targetAmount: 300 });
    const closed = makeGoal({ closedAt: "2026-05-20", id: "b", priority: 1 });
    // The whole $300 a month: one month.
    expect(goalOwnEta(input({ goal, ledgerGoals: [closed, goal] }))).toEqual({
      kind: "eta",
      date: new Date(2026, 6, 1),
    });
  });

  it("keeps an open goal that owes at its own priority", () => {
    const goal = makeGoal({ id: "a", priority: 1, targetAmount: 300 });
    const owing = makeGoal({
      id: "b",
      owedAmount: 50,
      priority: 3,
      targetAmount: 900,
    });
    // First of two: two thirds of $300 a month for $300, two months.
    expect(goalOwnEta(input({ goal, ledgerGoals: [owing, goal] }))).toEqual({
      kind: "eta",
      date: new Date(2026, 7, 1),
    });
  });

  it("gives a goal that owes only its own rank's share", () => {
    const first = makeGoal({ id: "b", priority: 1, targetAmount: 900 });
    const goal = makeGoal({
      id: "a",
      owedAmount: 50,
      priority: 2,
      targetAmount: 300,
    });
    // Second of two: a third of $300 a month for $300, three months.
    expect(goalOwnEta(input({ goal, ledgerGoals: [first, goal] }))).toEqual({
      kind: "eta",
      date: new Date(2026, 8, 1),
    });
  });

  it("says a funded goal is funded", () => {
    const goal = makeGoal({ targetAmount: 900, fundedAmount: 900 });
    expect(goalOwnEta(input({ goal, ledgerGoals: [goal] }))).toEqual({
      kind: "funded",
    });
  });

  it("gives no date while every deposit is from this month", () => {
    expect(
      goalOwnEta(input({ inflows: [{ date: "2026-06-02", amount: 300 }] })),
    ).toEqual({ kind: "no-history" });
  });

  it("counts deposits the budgets took as history", () => {
    expect(
      goalOwnEta(input({ inflows: [], budgetInflows: LAST_MONTH })),
    ).toEqual({ kind: "eta", date: new Date(2026, 8, 1) });
  });

  it("says nothing is left for goals when the budgets take it all", () => {
    expect(goalOwnEta(input({ monthlyAllocation: 0 }))).toEqual({
      kind: "no-rate",
    });
  });
});
