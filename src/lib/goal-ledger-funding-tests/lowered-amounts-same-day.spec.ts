import { describe, expect, it } from "vitest";

import { weeksCadence } from "@/lib/budgets/budget-repeat";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeExpense,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";
import {
  CREATED,
  figuresOn,
  type Scenario,
} from "@/lib/goal-ledger-funding-tests/lowered-amounts-fixtures";

const CUT = "2027-01-12";

describe("computeLedgerGoalFunding — spending on the day of a change (#1376)", () => {
  const monthly = (changes: Scenario["changes"]): Scenario => ({
    changes,
    first: { amount: 400 },
    spending: [[CUT, 300]],
  });

  it("never gives back what was spent that day", () => {
    const { left, rent } = figuresOn(CUT, monthly([[CUT, { amount: 240 }]]));
    expect({ left, rent }).toEqual({ left: 0, rent: 100 });
  });

  it("changes nothing for a raise", () => {
    expect(figuresOn(CUT, monthly([[CUT, { amount: 500 }]])).left).toBe(100);
  });

  it("matches spending the day before when it becomes monthly", () => {
    const toMonthly = (spentOn: string): Scenario => ({
      changes: [[CUT, { amount: 60 }]],
      first: { amount: 100, cadence: weeksCadence(1, CREATED, CREATED) },
      spending: [[spentOn, 90]],
    });
    expect(figuresOn(CUT, toMonthly(CUT))).toEqual(
      figuresOn(CUT, toMonthly("2027-01-11")),
    );
  });

  it("counts it after the change once a new Budget took what was freed", () => {
    const at = (time: string) => new Date(`${CUT}T${time}:00Z`);
    const food = makeGoal({
      createdAt: CREATED,
      id: "food",
      monthlyAmount: 100,
      openingAmount: 400,
      priorSettings: { [CUT]: { monthlyAmount: 400, priority: 1 } },
      refills: true,
    });
    const fuel = makeGoal({
      createdAt: CUT,
      createdAtTime: at("09:00").toISOString(),
      id: "fuel",
      monthlyAmount: 200,
      openingAmount: 200,
      priority: 2,
      refills: true,
    });
    delete food.targetAmount;
    delete fuel.targetAmount;
    const { owed, unassigned } = computeLedgerGoalFunding(
      [food, fuel],
      [
        makeDeposit(CREATED, 400, {
          createdAt: new Date("2027-01-01T00:00:00Z"),
        }),
        { ...makeGoalPurchase("food", CUT, 300), createdAt: at("18:00") },
      ],
    );
    expect({ owed: owed["food"], unassigned }).toEqual({
      owed: 200,
      unassigned: 100,
    });
  });

  it("counts it after the change once a Goal moved away that day", () => {
    const at = (time: string) => new Date(`${CUT}T${time}:00Z`);
    const food = makeGoal({
      createdAt: CREATED,
      id: "food",
      monthlyAmount: 100,
      openingAmount: 400,
      priorSettings: { [CUT]: { monthlyAmount: 400, priority: 1 } },
      refills: true,
    });
    delete food.targetAmount;
    const left = makeGoal({
      closedAt: CUT,
      createdAt: CREATED,
      deletedAt: CUT,
      id: "left",
      movedGoalId: "trip",
      priority: 2,
      targetAmount: 1000,
    });
    const { owed, unassigned } = computeLedgerGoalFunding(
      [food, left],
      [
        makeDeposit(CREATED, 400, {
          createdAt: new Date("2027-01-01T00:00:00Z"),
        }),
        makeExpense(CUT, 300, {
          createdAt: at("09:00"),
          goalId: "left",
          transferId: "left",
        }),
        { ...makeGoalPurchase("food", CUT, 300), createdAt: at("18:00") },
      ],
    );
    expect({ owed: owed["food"], unassigned }).toEqual({
      owed: 200,
      unassigned: 0,
    });
  });

  it("can't clear spending ahead on the day a month begins", () => {
    const { left, rent } = figuresOn("2027-02-01", {
      changes: [["2027-02-01", { amount: 99.99, cap: 0 }]],
      deposits: [["2027-01-05", 1000]],
      first: { amount: 100, cap: 0 },
      spending: [["2027-02-01", 150]],
    });
    expect({ left, rent }).toEqual({ left: -50, rent: 1000 });
  });

  it("keeps what a Goal spent the day its target came down", () => {
    // It holds $800 of the $1,200 until then.
    const { funded, owed } = computeLedgerGoalFunding(
      [
        makeGoal({
          id: "trip",
          priorSettings: { [CUT]: { priority: 1, targetAmount: 1000 } },
          targetAmount: 500,
        }),
        makeGoal({ id: "bike", priority: 2, targetAmount: 1000 }),
      ],
      [makeDeposit(CREATED, 1200), makeGoalPurchase("trip", CUT, 700)],
    );
    expect({ funded, owed: owed["trip"] ?? 0 }).toEqual({
      funded: { bike: 500, trip: 700 },
      owed: 0,
    });
  });

  it.each([
    ["its amount", { amount: 99, cap: 50 }],
    ["its cap", { amount: 100, cap: 40 }],
  ])("adds nothing to a short week it begins by lowering %s", (_, change) => {
    const cadence = weeksCadence(1, CREATED, CREATED);
    const { left } = figuresOn("2027-02-01", {
      changes: [["2027-02-01", { ...change, cadence }]],
      first: { amount: 100, cadence, cap: 50 },
      spending: [["2027-02-01", 150]],
    });
    expect(left).toBe(0);
  });

  it("keeps what it carried over when its cap is removed too", () => {
    const { left } = figuresOn("2027-02-01", {
      changes: [["2027-02-01", { amount: 99.99 }]],
      deposits: [["2027-01-05", 1000]],
      first: { amount: 100, cap: 0 },
    });
    expect(left).toBe(199.99);
  });
});
