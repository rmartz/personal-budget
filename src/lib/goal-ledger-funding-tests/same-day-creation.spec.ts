import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const DAY = "2026-03-10";
const at = (time: string) => new Date(`${DAY}T${time}:00.000Z`);

// An older goal, open since before the day.
const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 1000 });

/** A goal created on `DAY` at `time` (UTC). */
function createdAt(id: string, time: string, priority: number) {
  return makeGoal({
    id,
    priority,
    targetAmount: 1000,
    createdAt: DAY,
    createdAtTime: at(time).toISOString(),
  });
}

describe("computeLedgerGoalFunding — goals created during a day (#1039)", () => {
  it("gives a goal nothing from deposits recorded before it that day", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, createdAt("detailing", "10:00", 2)],
      [
        makeDeposit(DAY, 50, { createdAt: at("09:00") }),
        makeDeposit(DAY, 50, { createdAt: at("09:05") }),
      ],
    );
    expect(funded).toEqual({ roof: 100, detailing: 0 });
  });

  it("funds a goal from a deposit recorded after it that day", () => {
    const { funded } = computeLedgerGoalFunding(
      [createdAt("tires", "09:00", 1)],
      [makeDeposit(DAY, 50, { createdAt: at("09:30") })],
    );
    expect(funded).toEqual({ tires: 50 });
  });

  it("leaves a starting balance entered before any goal unassigned", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [createdAt("roof", "09:00", 1), createdAt("italy", "09:10", 2)],
      [makeDeposit(DAY, 500, { createdAt: at("08:00") })],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { roof: 0, italy: 0 },
      unassigned: 500,
    });
  });

  it("shares each part of the day among the goals created by then", () => {
    // The first $100 goes to roof alone; the later $60 is shared with deck.
    const { funded } = computeLedgerGoalFunding(
      [roof, createdAt("deck", "10:00", 2)],
      [
        makeDeposit(DAY, 100, { createdAt: at("09:00") }),
        makeDeposit(DAY, 60, { createdAt: at("11:00") }),
      ],
    );
    expect(funded).toEqual({ roof: 140, deck: 20 });
  });

  it("counts a deposit recorded at the same moment as a goal after it", () => {
    const { funded } = computeLedgerGoalFunding(
      [createdAt("tires", "09:00", 1)],
      [makeDeposit(DAY, 50, { createdAt: at("09:00") })],
    );
    expect(funded).toEqual({ tires: 50 });
  });

  it("lets spending before a goal and deposits after it settle in order", () => {
    // The 09:00 expense takes unassigned money below zero; the 11:00 deposit
    // refills it before any goal shares the rest.
    const { funded, unassigned } = computeLedgerGoalFunding(
      [createdAt("tires", "10:00", 1)],
      [
        makeExpense(DAY, 30, { createdAt: at("09:00") }),
        makeDeposit(DAY, 100, { createdAt: at("11:00") }),
      ],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { tires: 70 },
      unassigned: 0,
    });
  });

  it("shares the whole day with a goal that has no creation time", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, makeGoal({ id: "deck", priority: 2, createdAt: DAY })],
      [makeDeposit(DAY, 90, { createdAt: at("09:00") })],
    );
    expect(funded).toEqual({ roof: 60, deck: 30 });
  });

  it("counts every part of the day toward the deposit rate", () => {
    const { inflows } = computeLedgerGoalFunding(
      [roof, createdAt("deck", "10:00", 2)],
      [
        makeDeposit(DAY, 100, { createdAt: at("09:00") }),
        makeDeposit(DAY, 60, { createdAt: at("11:00") }),
      ],
    );
    expect(inflows).toEqual([{ date: DAY, amount: 160 }]);
  });
});
