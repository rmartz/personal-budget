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

  it("takes spending before a goal out of the day's later deposits", () => {
    // The $30 left unassigned the day before stays unassigned: the 09:00
    // expense comes out of the 11:00 deposit, as it would with no goal.
    const { funded, unassigned } = computeLedgerGoalFunding(
      [createdAt("tires", "10:00", 1)],
      [
        makeDeposit("2026-03-09", 30),
        makeExpense(DAY, 50, { createdAt: at("09:00") }),
        makeDeposit(DAY, 100, { createdAt: at("11:00") }),
      ],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { tires: 50 },
      unassigned: 30,
    });
  });

  it("takes spending after a goal out of the day's earlier deposits", () => {
    // The day nets to zero, as it would with no goal created in it.
    const { funded, unassigned } = computeLedgerGoalFunding(
      [roof, createdAt("deck", "10:00", 2)],
      [
        makeDeposit(DAY, 1000, { createdAt: at("09:00") }),
        makeExpense(DAY, 1000, { createdAt: at("11:00") }),
      ],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { roof: 0, deck: 0 },
      unassigned: 0,
    });
  });

  it("counts a split day's deposits toward the rate as an unsplit day", () => {
    // Unassigned money starts $50 below zero. The earmark's $50 rest (tires
    // is full) comes before deck; the plain deposit refills first either way.
    const tires = makeGoal({ id: "tires", priority: 1, targetAmount: 10 });
    const { inflows } = computeLedgerGoalFunding(
      [tires, createdAt("deck", "10:00", 2)],
      [
        makeDeposit("2026-03-09", 10),
        makeExpense("2026-03-09", 60),
        makeDeposit(DAY, 50, { goalId: "tires", createdAt: at("09:00") }),
        makeDeposit(DAY, 100, { createdAt: at("11:00") }),
      ],
    );
    expect(inflows.find(({ date }) => date === DAY)?.amount).toBe(50);
  });

  it("shares the whole day with a goal that has no creation time", () => {
    const { funded } = computeLedgerGoalFunding(
      [roof, makeGoal({ id: "deck", priority: 2, createdAt: DAY })],
      [makeDeposit(DAY, 90, { createdAt: at("09:00") })],
    );
    expect(funded).toEqual({ roof: 60, deck: 30 });
  });

  it("holds money for overspending among the goals created by then", () => {
    // Trip closed owing $60, and roof opened after the January deposit, so
    // that funded trip alone. The hold lets only part of the 09:00 $70 flow,
    // shared between trip and roof: deck, created later, takes no share, and
    // counting it would let less flow.
    const trip = makeGoal({
      id: "trip",
      priority: 2,
      targetAmount: 100,
      closedAt: "2026-01-03",
    });
    const laterRoof = { ...roof, createdAt: "2026-02-01" };
    const { funded } = computeLedgerGoalFunding(
      [trip, laterRoof, createdAt("deck", "10:00", 3)],
      [
        makeDeposit("2026-01-02", 100),
        makeGoalPurchase("trip", "2026-01-03", 160),
        makeDeposit(DAY, 70, { createdAt: at("09:00") }),
      ],
    );
    expect({ roof: funded["roof"], deck: funded["deck"] }).toEqual({
      roof: 10,
      deck: 0,
    });
  });

  it("lets held money go to the goals sharing when a later deposit frees it", () => {
    // The 09:00 $70 is mostly held for trip's $60; the 11:00 $200 repays
    // trip and frees it, so it flows on with the 11:00 money to roof and to
    // deck, created at 10:00, as held money does across days: deck takes $80,
    // where the 11:00 money alone would give it $56.
    const trip = makeGoal({
      id: "trip",
      priority: 2,
      targetAmount: 100,
      closedAt: "2026-01-03",
    });
    const laterRoof = { ...roof, createdAt: "2026-02-01" };
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [trip, laterRoof, createdAt("deck", "10:00", 3)],
      [
        makeDeposit("2026-01-02", 100),
        makeGoalPurchase("trip", "2026-01-03", 160),
        makeDeposit(DAY, 70, { createdAt: at("09:00") }),
        makeDeposit(DAY, 200, { createdAt: at("11:00") }),
      ],
    );
    expect({ owed, unassigned, deck: funded["deck"] }).toEqual({
      owed: {},
      unassigned: 0,
      deck: 80,
    });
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
