import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
  makeExpense,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const roof = makeGoal({ id: "roof", priority: 1 });
const italy = makeGoal({ id: "italy", priority: 2, targetAmount: 500 });

describe("computeLedgerGoalFunding — one-off deposits", () => {
  it("funds goals exactly as a plain deposit does", () => {
    const plain = computeLedgerGoalFunding(
      [roof, italy],
      [makeExpense("2026-01-04", 50), makeDeposit("2026-01-05", 330)],
    );
    const oneOff = computeLedgerGoalFunding(
      [roof, italy],
      [
        makeExpense("2026-01-04", 50),
        makeDeposit("2026-01-05", 330, { kind: "oneOff" }),
      ],
    );
    expect({ funded: oneOff.funded, unassigned: oneOff.unassigned }).toEqual({
      funded: plain.funded,
      unassigned: plain.unassigned,
    });
  });

  it("adds nothing to the inflows", () => {
    const { inflows } = computeLedgerGoalFunding(
      [roof, italy],
      [makeDeposit("2026-01-05", 300, { kind: "oneOff" })],
    );
    expect(inflows).toEqual([]);
  });

  it("counts only the plain deposit on a day with both", () => {
    const { inflows } = computeLedgerGoalFunding(
      [roof, italy],
      [
        makeDeposit("2026-01-05", 800, { kind: "oneOff" }),
        makeDeposit("2026-01-05", 200),
      ],
    );
    expect(inflows).toEqual([{ date: "2026-01-05", amount: 200 }]);
  });

  it("refills negative unassigned money from the plain deposit first", () => {
    // Alone, 200 would have refilled 150 of overspending and offered 50.
    const { inflows } = computeLedgerGoalFunding(
      [roof, italy],
      [
        makeExpense("2026-01-04", 150),
        makeDeposit("2026-01-05", 800, { kind: "oneOff" }),
        makeDeposit("2026-01-05", 200),
      ],
    );
    expect(inflows).toEqual([{ date: "2026-01-05", amount: 50 }]);
  });

  it("takes a negative earmark rest from the plain deposit", () => {
    // A negative-amount earmark leaves a rest of -150 in the day's net.
    const { inflows } = computeLedgerGoalFunding(
      [roof, italy],
      [
        makeDeposit("2026-01-05", 100),
        makeEarmark("roof", "2026-01-05", -150),
        makeDeposit("2026-01-05", 500, { kind: "oneOff" }),
      ],
    );
    expect(inflows).toEqual([]);
  });

  describe("held for overspending", () => {
    const roof1000 = makeGoal({ id: "roof", priority: 1, targetAmount: 1000 });
    const italy1000 = makeGoal({
      id: "italy",
      priority: 2,
      targetAmount: 1000,
    });
    // Roof's purchase leaves it owing, so the 7th's deposit is held; the
    // earmark on the 8th repays roof and lets the held money flow.
    const heldThenFlowing = (kind: "oneOff" | undefined) =>
      computeLedgerGoalFunding(
        [roof1000, italy1000],
        [
          makeDeposit("2026-01-05", 300, { kind: "oneOff" }),
          makeGoalPurchase("roof", "2026-01-06", 500),
          makeDeposit("2026-01-07", 300, kind === undefined ? {} : { kind }),
          makeEarmark("roof", "2026-01-08", 400),
        ],
      ).inflows;

    it("counts a plain deposit when its held money flows", () => {
      expect(heldThenFlowing(undefined)).toEqual([
        { date: "2026-01-07", amount: 0.01 },
        { date: "2026-01-08", amount: 299.99 },
      ]);
    });

    it("leaves out a one-off deposit's held money when it flows", () => {
      expect(heldThenFlowing("oneOff")).toEqual([]);
    });

    it("leaves out an earmark's held rest when it flows", () => {
      // Italy can't take all of the earmark; its rest is held for roof.
      const { inflows } = computeLedgerGoalFunding(
        [roof1000, italy1000],
        [
          makeDeposit("2026-01-05", 300, { kind: "oneOff" }),
          makeGoalPurchase("roof", "2026-01-06", 500),
          makeEarmark("italy", "2026-01-07", 1500),
          makeEarmark("roof", "2026-01-08", 400),
        ],
      );
      expect(inflows).toEqual([]);
    });

    it("counts ordinary money held after spending used up held one-off money", () => {
      // The 8th's expense takes the held one-off money, so the 9th's plain
      // deposit, held in its place, counts when it flows.
      const { inflows } = computeLedgerGoalFunding(
        [roof1000, italy1000],
        [
          makeDeposit("2026-01-05", 300, { kind: "oneOff" }),
          makeGoalPurchase("roof", "2026-01-06", 500),
          makeDeposit("2026-01-07", 300, { kind: "oneOff" }),
          makeExpense("2026-01-08", 300),
          makeDeposit("2026-01-09", 300),
          makeEarmark("roof", "2026-01-10", 400),
        ],
      );
      expect(inflows).toEqual([
        { date: "2026-01-09", amount: 0.01 },
        { date: "2026-01-10", amount: 299.98 },
      ]);
    });

    it("counts ordinary money held after a deleted goal's debt used up held one-off money", () => {
      // Deleting roof settles its debt from the held one-off money, so the
      // 9th's plain deposit, held for italy, counts when it flows.
      const { inflows } = computeLedgerGoalFunding(
        [
          { ...roof1000, deletedAt: "2026-01-08" },
          italy1000,
          makeGoal({ id: "shed", priority: 3, targetAmount: 1000 }),
        ],
        [
          makeDeposit("2026-01-05", 600, { kind: "oneOff" }),
          makeGoalPurchase("roof", "2026-01-06", 500),
          makeGoalPurchase("italy", "2026-01-06", 500),
          makeDeposit("2026-01-07", 300, { kind: "oneOff" }),
          makeDeposit("2026-01-09", 300),
          makeEarmark("italy", "2026-01-10", 600),
        ],
      );
      expect(inflows).toEqual([
        { date: "2026-01-09", amount: 125 },
        { date: "2026-01-10", amount: 175 },
      ]);
    });
  });

  it("leaves out a starting balance", () => {
    const { inflows } = computeLedgerGoalFunding(
      [roof, italy],
      [makeDeposit("2026-01-05", 300, { kind: "startingBalance" })],
    );
    expect(inflows).toEqual([]);
  });
});
