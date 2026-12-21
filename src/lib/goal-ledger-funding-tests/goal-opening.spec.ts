import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  DAY,
  savedEarlier,
} from "@/lib/goal-ledger-funding-tests/opening-fixtures";

/** A goal created on `DAY` with `openingAmount` already saved. */
const trip = (openingAmount: number) =>
  makeGoal({
    id: "trip",
    priority: 1,
    targetAmount: 2000,
    openingAmount,
    createdAt: DAY,
  });

describe("computeLedgerGoalFunding — a goal's already saved (#849)", () => {
  it("opens with all of it even past the free money", () => {
    const { funded } = computeLedgerGoalFunding(
      [trip(800)],
      [savedEarlier(500)],
    );
    expect(funded).toEqual({ trip: 800 });
  });

  it("takes unassigned money below zero for what wasn't free", () => {
    const { unassigned } = computeLedgerGoalFunding(
      [trip(800)],
      [savedEarlier(500)],
    );
    expect(unassigned).toBe(-300);
  });

  it("has a later deposit refill unassigned money first", () => {
    // The trip is still short of its target, but the deposit refills the
    // $300 it took past the free money before it reaches the goal.
    const { funded, unassigned } = computeLedgerGoalFunding(
      [trip(800)],
      [savedEarlier(500), makeDeposit("2026-03-12", 400)],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { trip: 900 },
      unassigned: 0,
    });
  });

  it("never opens past its target", () => {
    const { funded } = computeLedgerGoalFunding(
      [trip(2500)],
      [savedEarlier(500)],
    );
    expect(funded).toEqual({ trip: 2000 });
  });

  it("leaves a budget created after it nothing to open with", () => {
    const fuel = makeGoal({
      id: "fuel",
      priority: 2,
      targetAmount: 300,
      monthlyAmount: 60,
      refills: true,
      openingAmount: 60,
      createdAt: "2026-03-11",
    });
    const { opened } = computeLedgerGoalFunding(
      [trip(800), fuel],
      [savedEarlier(500)],
    );
    expect(opened).toEqual({ trip: 800 });
  });
});
