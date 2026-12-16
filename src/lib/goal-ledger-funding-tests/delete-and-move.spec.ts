import { describe, expect, it } from "vitest";

import {
  computeLedgerGoalFunding,
  withGoalFunding,
} from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

// Deleted on 02-01, after spending 100 of the 200 it held.
const deletedTrip = makeGoal({
  id: "trip",
  priority: 1,
  closedAt: "2026-02-01",
  deletedAt: "2026-02-01",
});
const buffer = makeGoal({ id: "buffer", priority: 2 });

describe("computeLedgerGoalFunding — deleted goals", () => {
  it("gives a deleted goal's unspent funding to the open goals on the day it was deleted", () => {
    const { funded } = computeLedgerGoalFunding(
      [deletedTrip, buffer],
      [
        makeDeposit("2026-01-05", 300),
        makeGoalPurchase("trip", "2026-01-10", 100),
      ],
    );
    expect(funded["buffer"]).toBe(200);
  });

  it("leaves a deleted goal out of the goals it funds", () => {
    const funded = withGoalFunding([deletedTrip, buffer], []);
    expect(funded.map((goal) => goal.id)).toEqual(["buffer"]);
  });
});

describe("computeLedgerGoalFunding — moved goals", () => {
  const roof = makeGoal({ id: "roof", priority: 1 });

  it("funds a moved goal alone with the funding it brought", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, makeGoal({ id: "bike", priority: 2, createdAt: "2026-05-04" })],
      [makeDeposit("2026-05-04", 300, { goalId: "bike" })],
    );
    expect(funded).toEqual({ roof: 0, bike: 300 });
  });

  it("shares what a moved goal brought beyond its target as a deposit", () => {
    const { funded } = computeLedgerGoalFunding(
      [
        roof,
        makeGoal({
          id: "bike",
          priority: 2,
          targetAmount: 200,
          createdAt: "2026-05-04",
        }),
      ],
      [makeDeposit("2026-05-04", 300, { goalId: "bike" })],
    );
    expect(funded).toEqual({ roof: 100, bike: 200 });
  });

  it("treats funding brought for a goal not in the ledger as a plain deposit", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof],
      [makeDeposit("2026-05-04", 300, { goalId: "gone" })],
    );
    expect(funded["roof"]).toBe(300);
  });

  it("leaves the old ledger's goals as they were when a goal moves out with its funding", () => {
    // The goal's old-ledger record, deleted on the move, and the transfer out.
    const movedOut = makeGoal({
      id: "bike-old",
      priority: 1,
      closedAt: "2026-05-04",
      deletedAt: "2026-05-04",
    });
    const { funded } = computeLedgerGoalFunding(
      [movedOut, makeGoal({ id: "tent", priority: 2 })],
      [
        makeDeposit("2026-01-05", 300),
        makeGoalPurchase("bike-old", "2026-05-04", 200),
      ],
    );
    expect(funded["tent"]).toBe(100);
  });
});
