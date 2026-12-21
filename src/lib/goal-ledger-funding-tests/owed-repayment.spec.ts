import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const trip = makeGoal({ id: "trip", priority: 1, targetAmount: 1000 });
const buffer = makeGoal({ id: "buffer", priority: 2 });

describe("computeLedgerGoalFunding — a purchase beyond the goal's funding", () => {
  it("owes all of it, leaving unassigned money alone (#759 UAT)", () => {
    // The goal takes $100 of $500; its $400 purchase owes the other $300,
    // and the $400 no goal holds stays unassigned.
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [{ ...trip, targetAmount: 100 }],
      [
        makeDeposit("2026-01-02", 500),
        makeGoalPurchase("trip", "2026-01-03", 400),
      ],
    );
    expect({ funded, owed, unassigned }).toEqual({
      funded: { trip: 100 },
      owed: { trip: 300 },
      unassigned: 400,
    });
  });

  it("keeps the debt of a goal its purchase closes, and repays it from later deposits", () => {
    // A single purchase closes the goal the day it is bought: the closed
    // goal keeps owing $300 and takes the next deposit up to that.
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [{ ...trip, targetAmount: 100, closedAt: "2026-01-03" }],
      [
        makeDeposit("2026-01-02", 500),
        makeGoalPurchase("trip", "2026-01-03", 400),
        makeDeposit("2026-01-10", 350),
      ],
    );
    expect({ funded, owed, unassigned }).toEqual({
      funded: { trip: 400 },
      owed: {},
      unassigned: 450,
    });
  });

  it("lets a gift earmarked on the purchase day pay past the target", () => {
    // $100 funded; on the day it is bought for $150 and closes, a $50 gift
    // earmarked for it pays the rest, so it owes nothing.
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [{ ...trip, targetAmount: 100, closedAt: "2026-01-03" }],
      [
        makeDeposit("2026-01-02", 100),
        makeEarmark("trip", "2026-01-03", 50),
        makeGoalPurchase("trip", "2026-01-03", 150),
      ],
    );
    expect({ funded, owed, unassigned }).toEqual({
      funded: { trip: 150 },
      owed: {},
      unassigned: 0,
    });
  });

  it("shares a plain deposit on the purchase day as on any other day", () => {
    // Without an earmark the deposit isn't the goal's: it stays unassigned,
    // and the closed goal owes the $50 until later deposits repay it.
    const { owed, unassigned } = computeLedgerGoalFunding(
      [{ ...trip, targetAmount: 100, closedAt: "2026-01-03" }],
      [
        makeDeposit("2026-01-02", 100),
        makeDeposit("2026-01-03", 50),
        makeGoalPurchase("trip", "2026-01-03", 150),
      ],
    );
    expect({ owed, unassigned }).toEqual({
      owed: { trip: 50 },
      unassigned: 50,
    });
  });

  it("leaves unassigned money where it was while the goal owes", () => {
    const { unassigned } = computeLedgerGoalFunding(
      [trip],
      [
        makeDeposit("2026-01-02", 100),
        makeGoalPurchase("trip", "2026-01-03", 400),
      ],
    );
    expect(unassigned).toBe(0);
  });

  it("keeps the ledger balanced: unassigned plus every goal's unspent funding", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [
        { ...trip, priority: 2 },
        { ...buffer, priority: 1 },
      ],
      [
        makeGoalPurchase("trip", "2026-01-03", 600),
        makeDeposit("2026-01-05", 300),
      ],
    );
    // The ledger holds $300 − $600 = −$300.
    expect(
      unassigned + (funded["trip"] ?? 0) - 600 + (funded["buffer"] ?? 0),
    ).toBe(-300);
  });
});

describe("computeLedgerGoalFunding — repaying an owed goal", () => {
  it("repays it at its own priority, not ahead of the goals above it", () => {
    const { funded } = computeLedgerGoalFunding(
      [
        { ...trip, priority: 2 },
        { ...buffer, priority: 1 },
      ],
      [
        makeGoalPurchase("trip", "2026-01-03", 600),
        makeDeposit("2026-01-05", 300),
      ],
    );
    expect(funded).toEqual({ buffer: 200, trip: 100 });
  });

  it("funds it up to what it spent, past its target", () => {
    const { funded } = computeLedgerGoalFunding(
      [{ ...trip, targetAmount: 100 }],
      [
        makeGoalPurchase("trip", "2026-01-03", 400),
        makeDeposit("2026-01-05", 1000),
      ],
    );
    expect(funded["trip"]).toBe(400);
  });

  it("funds it only to its target once the purchase is deleted", () => {
    const { funded } = computeLedgerGoalFunding(
      [{ ...trip, targetAmount: 100 }],
      [makeDeposit("2026-01-05", 1000)],
    );
    expect(funded["trip"]).toBe(100);
  });
});

describe("computeLedgerGoalFunding — a closed goal still owed", () => {
  // Trip closed with its purchase on Feb 1; buffer moved up to priority 1.
  const closedTrip = { ...trip, closedAt: "2026-02-01" };
  const movedUp = {
    ...buffer,
    priority: 1,
    priorSettings: { "2026-02-01": { priority: 2, targetAmount: 10_000 } },
  };
  const purchase = makeGoalPurchase("trip", "2026-02-01", 500);

  it("keeps being repaid, at the priority it closed with", () => {
    const { funded } = computeLedgerGoalFunding(
      [closedTrip, movedUp],
      [purchase, makeDeposit("2026-03-01", 300)],
    );
    expect(funded).toEqual({ buffer: 100, trip: 200 });
  });

  it("is repaid only what it owes", () => {
    const { funded } = computeLedgerGoalFunding(
      [closedTrip, movedUp],
      [purchase, makeDeposit("2026-03-01", 9000)],
    );
    expect(funded["trip"]).toBe(500);
  });

  it("settles its debt from unassigned money once deleted", () => {
    const { funded } = computeLedgerGoalFunding(
      [{ ...closedTrip, deletedAt: "2026-02-15" }, movedUp],
      [purchase, makeDeposit("2026-03-01", 300)],
    );
    // The $300 refills the $500 the deleted goal owed; buffer gets nothing.
    expect(funded).toEqual({ buffer: 0, trip: 500 });
  });
});

describe("computeLedgerGoalFunding — owed goals' edge cases", () => {
  it("settles at once a purchase dated after its goal was deleted", () => {
    const deleted = {
      ...trip,
      closedAt: "2026-02-01",
      deletedAt: "2026-02-01",
    };
    const { funded } = computeLedgerGoalFunding(
      [deleted, buffer],
      [
        makeGoalPurchase("trip", "2026-02-10", 500),
        makeDeposit("2026-03-01", 300),
      ],
    );
    // The $300 refills unassigned money; the hidden goal takes none of it.
    expect(funded).toEqual({ buffer: 0, trip: 500 });
  });

  it("repays a goal during a closed period it later reopened from", () => {
    const reopened = {
      ...trip,
      closedPeriods: [{ closedAt: "2026-02-01", reopenedAt: "2026-04-01" }],
    };
    const { funded } = computeLedgerGoalFunding(
      [reopened],
      [
        makeGoalPurchase("trip", "2026-02-01", 500),
        makeDeposit("2026-03-01", 200),
      ],
    );
    expect(funded["trip"]).toBe(200);
  });
});

describe("computeLedgerGoalFunding — what each goal owes", () => {
  it("reports what an owed goal still owes", () => {
    const { owed } = computeLedgerGoalFunding(
      [
        { ...trip, priority: 2 },
        { ...buffer, priority: 1 },
      ],
      [
        makeGoalPurchase("trip", "2026-01-03", 600),
        makeDeposit("2026-01-05", 300),
      ],
    );
    expect(owed).toEqual({ trip: 500 });
  });

  it("settles an open goal deleted while owed from unassigned money, taking none of that day's deposit", () => {
    // Deleting an open goal closes it the same day. While it owes, it takes
    // no share of the day's deposit; unassigned money settles what it owes.
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [{ ...trip, closedAt: "2026-01-05", deletedAt: "2026-01-05" }, buffer],
      [
        makeGoalPurchase("trip", "2026-01-03", 600),
        makeDeposit("2026-01-05", 300),
      ],
    );
    // Buffer takes the whole $300; trip's $600 owed comes out of unassigned
    // money.
    expect({ funded, owed, unassigned }).toEqual({
      funded: { buffer: 300, trip: 600 },
      owed: {},
      unassigned: -600,
    });
  });

  it("repays a goal closing owed from another goal closing the same day", () => {
    const { funded, owed } = computeLedgerGoalFunding(
      [
        { ...trip, closedAt: "2026-01-05" },
        { ...buffer, closedAt: "2026-01-05", targetAmount: 300 },
      ],
      [
        makeDeposit("2026-01-02", 300),
        makeGoalPurchase("trip", "2026-01-05", 1000),
      ],
    );
    // Trip spends its $200 and owes $800; buffer's $100 release repays it.
    expect({ funded, owed }).toEqual({
      funded: { buffer: 0, trip: 300 },
      owed: { trip: 700 },
    });
  });
});
