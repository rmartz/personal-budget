import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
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
        makeDeposit("2026-01-05", 330, { oneOff: true }),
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
      [makeDeposit("2026-01-05", 300, { oneOff: true })],
    );
    expect(inflows).toEqual([]);
  });

  it("counts only the plain deposit on a day with both", () => {
    const { inflows } = computeLedgerGoalFunding(
      [roof, italy],
      [
        makeDeposit("2026-01-05", 800, { oneOff: true }),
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
        makeDeposit("2026-01-05", 800, { oneOff: true }),
        makeDeposit("2026-01-05", 200),
      ],
    );
    expect(inflows).toEqual([{ date: "2026-01-05", amount: 50 }]);
  });
});
