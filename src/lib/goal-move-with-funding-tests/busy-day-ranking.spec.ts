import { describe, expect, it } from "vitest";

import {
  fundingLeftBehind,
  makeGoal,
  makeStoredTransaction,
  moveOut,
} from "@/lib/goal-move-with-funding-tests/busy-day-fixtures";
import type { StoredUserData } from "@/lib/user-data";

const MOVE_DAY = "2026-02-01";

/** Ledger "home" with `goals`, a deposit on 01-05 and one on the move day. */
function makeUserData(
  goals: StoredUserData["budgetLedgerSavingsGoals"] extends
    Record<string, infer L> | undefined
    ? L
    : never,
  moveDayDeposit = 300,
): StoredUserData {
  return {
    budgetLedgerSavingsGoals: { home: goals },
    budgetLedgerTransactions: {
      home: {
        pay: makeStoredTransaction("deposit", "2026-01-05", 900),
        payday: makeStoredTransaction("deposit", MOVE_DAY, moveDayDeposit),
      },
    },
  };
}

function expectUnchangedByMove(
  before: StoredUserData,
  goalId: string,
  othersLeft: string[],
) {
  expect(
    fundingLeftBehind(moveOut(before, goalId, MOVE_DAY), othersLeft),
  ).toEqual(fundingLeftBehind(before, othersLeft));
}

describe("moveGoalWithFunding — a goal closed and moved the same day", () => {
  it("leaves the other goals' funding as it was", () => {
    const before = makeUserData({
      roof: makeGoal("Roof", 1000, 1),
      bike: makeGoal("Bike", 1000, 2, { closedAt: MOVE_DAY }),
      cot: makeGoal("Cot", 300, 3, { closedAt: MOVE_DAY }),
      van: makeGoal("Van", 1000, 4),
    });
    expectUnchangedByMove(before, "bike", ["roof", "van"]);
  });
});

describe("moveGoalWithFunding — a goal sharing its priority", () => {
  it("leaves the other goals' funding as it was", () => {
    const before = makeUserData({
      bike: makeGoal("Bike", 100_000, 1),
      car: makeGoal("Car", 100_000, 1),
      van: makeGoal("Van", 100_000, 2),
    });
    expectUnchangedByMove(before, "bike", ["car", "van"]);
  });

  it("leaves goals sharing a priority below it sharing it still", () => {
    const before = makeUserData({
      roof: makeGoal("Roof", 100_000, 1),
      neo: makeGoal("Neo", 100_000, 1, { createdAt: MOVE_DAY }),
      bike: makeGoal("Bike", 100_000, 2),
    });
    expectUnchangedByMove(before, "bike", ["roof", "neo"]);
  });
});

describe("moveGoalWithFunding — a move the day a goal above it reopened", () => {
  it("leaves the other goals' funding as it was", () => {
    const before = makeUserData({
      roof: makeGoal("Roof", 100_000, 1, {
        closedPeriods: { p1: { closedAt: "2026-01-20", reopenedAt: MOVE_DAY } },
      }),
      bike: makeGoal("Bike", 100_000, 2),
      van: makeGoal("Van", 100_000, 3),
    });
    expectUnchangedByMove(before, "bike", ["roof", "van"]);
  });
});
