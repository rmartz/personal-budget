import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

const groceries = makeGoal({
  id: "groceries",
  priority: 1,
  targetAmount: 300,
  refills: true,
});
const roof = makeGoal({ id: "roof", priority: 2, targetAmount: 10_000 });

describe("computeLedgerGoalFunding — budgets", () => {
  it("refills what was spent from later deposits", () => {
    const { funded, unassigned } = computeLedgerGoalFunding(
      [groceries],
      [
        makeDeposit("2026-01-05", 300),
        makeGoalPurchase("groceries", "2026-01-10", 200),
        makeDeposit("2026-01-15", 500),
      ],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { groceries: 500 },
      unassigned: 300,
    });
  });

  it("refills again after each spend", () => {
    const { funded } = computeLedgerGoalFunding(
      [groceries],
      [
        makeDeposit("2026-01-05", 300),
        makeGoalPurchase("groceries", "2026-01-06", 100),
        makeDeposit("2026-01-07", 100),
        makeGoalPurchase("groceries", "2026-01-08", 300),
        makeDeposit("2026-01-09", 300),
      ],
    );
    expect(funded).toEqual({ groceries: 700 });
  });

  it("owes what was spent beyond its funding", () => {
    const { owed } = computeLedgerGoalFunding(
      [groceries],
      [
        makeDeposit("2026-01-05", 300),
        makeGoalPurchase("groceries", "2026-01-10", 400),
      ],
    );
    expect(owed).toEqual({ groceries: 100 });
  });

  it("owes all of an overspend, leaving unassigned money alone (#759 UAT)", () => {
    // Car Wash: a $50 budget with nothing funded yet, while the ledger holds
    // $20 that no goal does. Spending $25 from it owes the whole $25.
    const carWash = makeGoal({
      id: "car-wash",
      priority: 1,
      targetAmount: 50,
      refills: true,
      createdAt: "2026-01-10",
    });
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [carWash],
      [
        makeDeposit("2026-01-05", 20),
        makeGoalPurchase("car-wash", "2026-01-10", 25),
      ],
    );
    expect({ funded, owed, unassigned }).toEqual({
      funded: { "car-wash": 0 },
      owed: { "car-wash": 25 },
      unassigned: 20,
    });
  });

  it("is repaid only through its normal share, holding the rest (#759 UAT)", () => {
    // Car Wash owes $25 with $20 unassigned. Of the next $40 it takes its
    // two-thirds share, which repays it; the $20 already unassigned stays.
    const carWash = makeGoal({
      id: "car-wash",
      priority: 1,
      targetAmount: 50,
      refills: true,
      createdAt: "2026-01-10",
    });
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [carWash, { ...roof, priority: 2, createdAt: "2026-01-11" }],
      [
        makeDeposit("2026-01-05", 20),
        makeGoalPurchase("car-wash", "2026-01-10", 25),
        makeDeposit("2026-01-15", 40),
      ],
    );
    expect({ funded, owed, unassigned }).toEqual({
      funded: { "car-wash": 26.67, roof: 13.33 },
      owed: {},
      unassigned: 20,
    });
  });

  it("keeps unassigned money covering what it still owes", () => {
    // $10 in: Car Wash's share can't cover its $25 with only $20
    // unassigned, so $5 is held and the rest shared.
    const carWash = makeGoal({
      id: "car-wash",
      priority: 1,
      targetAmount: 50,
      refills: true,
      createdAt: "2026-01-10",
    });
    const { owed, unassigned } = computeLedgerGoalFunding(
      [carWash, { ...roof, priority: 2, createdAt: "2026-01-11" }],
      [
        makeDeposit("2026-01-05", 20),
        makeGoalPurchase("car-wash", "2026-01-10", 25),
        makeDeposit("2026-01-15", 10),
      ],
    );
    expect(unassigned).toBeGreaterThanOrEqual(owed["car-wash"] ?? 0);
  });

  it("takes no share of deposits while it is full", () => {
    const { funded } = computeLedgerGoalFunding(
      [groceries, roof],
      [
        makeEarmark("groceries", "2026-01-05", 300),
        makeDeposit("2026-01-06", 600),
      ],
    );
    expect(funded).toEqual({ groceries: 300, roof: 600 });
  });

  it("takes an earmark up to its target plus what it has spent", () => {
    const { funded } = computeLedgerGoalFunding(
      [groceries, roof],
      [
        makeEarmark("groceries", "2026-01-05", 300),
        makeGoalPurchase("groceries", "2026-01-06", 200),
        makeEarmark("groceries", "2026-01-07", 500),
      ],
    );
    expect(funded).toEqual({ groceries: 500, roof: 300 });
  });

  it("gives back what is left above a lowered target", () => {
    const lowered = {
      ...groceries,
      targetAmount: 200,
      priorSettings: { "2026-01-20": { priority: 1, targetAmount: 300 } },
    };
    const { funded, unassigned } = computeLedgerGoalFunding(
      [lowered],
      [
        makeDeposit("2026-01-05", 300),
        makeGoalPurchase("groceries", "2026-01-10", 100),
        makeDeposit("2026-01-15", 100),
      ],
    );
    expect({ funded, unassigned }).toEqual({
      funded: { groceries: 300 },
      unassigned: 100,
    });
  });
});
