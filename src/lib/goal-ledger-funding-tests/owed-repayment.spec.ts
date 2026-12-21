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

describe("computeLedgerGoalFunding — holding deposits for overspending (#759 UAT)", () => {
  // A ($1,000, priority 1) is funded $100 and spends $300, so it is $200
  // overspent; B (priority 2) opens after that.
  const a = makeGoal({ id: "a", priority: 1, targetAmount: 1000 });
  const b = makeGoal({
    id: "b",
    priority: 2,
    targetAmount: 1000,
    createdAt: "2026-01-03",
  });
  const overspent = [
    makeDeposit("2026-01-01", 100),
    makeGoalPurchase("a", "2026-01-02", 300),
  ];

  it("gives an overspent goal only its normal share of a deposit", () => {
    // $500 shared 2:1 is $333.33 to A: the $200 held to match A's overspend
    // flows on as A's share repays it.
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [a, b],
      [...overspent, makeDeposit("2026-01-04", 500)],
    );
    expect({ funded, owed, unassigned }).toEqual({
      funded: { a: 433.33, b: 166.67 },
      owed: {},
      unassigned: 0,
    });
  });

  it("holds as much of a deposit as the overspending still to repay", () => {
    // Of $250, $150 can flow (A $100, B $50) while the $100 A still owes
    // stays held.
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [a, b],
      [...overspent, makeDeposit("2026-01-04", 250)],
    );
    expect({ funded, owed, unassigned }).toEqual({
      funded: { a: 200.01, b: 50 },
      owed: { a: 99.99 },
      unassigned: 99.99,
    });
  });

  it("holds the whole of a deposit smaller than the overspending", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [a, b],
      [...overspent, makeDeposit("2026-01-04", 150)],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { a: 100, b: 0 },
      unassigned: 150,
    });
  });

  it("settles a deleted goal's debt from what was held for it", () => {
    // $100 is unassigned before any goal opens. A owes $100 and C $200, so
    // $200 of the next deposit is held. Deleting A settles its $100 from
    // that, and once an earmark repays C the rest flows on: the first $100
    // is never handed out.
    const opened = { createdAt: "2026-01-02", targetAmount: 1000 };
    const { unassigned } = computeLedgerGoalFunding(
      [
        makeGoal({
          id: "a",
          priority: 1,
          ...opened,
          deletedAt: "2026-01-05",
          closedAt: "2026-01-05",
        }),
        makeGoal({ id: "c", priority: 2, ...opened }),
        makeGoal({ id: "b", priority: 3, ...opened }),
      ],
      [
        makeDeposit("2026-01-01", 100),
        makeGoalPurchase("a", "2026-01-03", 100),
        makeGoalPurchase("c", "2026-01-03", 200),
        makeDeposit("2026-01-04", 200),
        makeEarmark("c", "2026-01-06", 200),
      ],
    );
    expect(unassigned).toBeCloseTo(100, 1);
  });

  it("repays a closed goal ahead of the open goals", () => {
    // Trip closed owing $500 ranks first; open, at priority 2, it would take
    // a third of what flows rather than two thirds.
    const closed = { ...trip, closedAt: "2026-02-01" };
    const { funded } = computeLedgerGoalFunding(
      [closed, { ...buffer, priority: 1 }],
      [
        makeGoalPurchase("trip", "2026-02-01", 500),
        makeDeposit("2026-03-01", 650),
      ],
    );
    expect(funded).toEqual({ trip: 300.01, buffer: 150 });
  });

  it("repays an open goal at its own priority", () => {
    const { funded } = computeLedgerGoalFunding(
      [
        { ...trip, priority: 2 },
        { ...buffer, priority: 1 },
      ],
      [
        makeGoalPurchase("trip", "2026-02-01", 500),
        makeDeposit("2026-03-01", 650),
      ],
    );
    expect(funded).toEqual({ trip: 75, buffer: 150 });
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

  it("holds a deposit no larger than what it still owes", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [closedTrip, movedUp],
      [purchase, makeDeposit("2026-03-01", 300)],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { buffer: 0, trip: 0 },
      unassigned: 300,
    });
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
        makeDeposit("2026-03-01", 700),
      ],
    );
    expect(funded["trip"]).toBe(500);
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
        makeDeposit("2026-01-05", 900),
      ],
    );
    // $600 is held; trip, at priority 2, takes a third of what flows.
    expect(owed).toEqual({ trip: 450 });
  });

  it("settles an open goal deleted while owed from unassigned money, taking none of that day's deposit", () => {
    // Deleting an open goal closes it the same day. While it owes, it takes
    // no share of the day's deposit, which is held for its overspending;
    // unassigned money then settles what it owes.
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [{ ...trip, closedAt: "2026-01-05", deletedAt: "2026-01-05" }, buffer],
      [
        makeGoalPurchase("trip", "2026-01-03", 600),
        makeDeposit("2026-01-05", 300),
      ],
    );
    expect({ funded, owed, unassigned }).toEqual({
      funded: { buffer: 0, trip: 600 },
      owed: {},
      unassigned: -300,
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
    // Trip spends its $200 and owes $800; buffer's $100 release is held.
    expect({ funded, owed }).toEqual({
      funded: { buffer: 0, trip: 200 },
      owed: { trip: 800 },
    });
  });
});
