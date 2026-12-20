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

  it("repays what it owes before refilling to its target", () => {
    const { funded, owed, unassigned } = computeLedgerGoalFunding(
      [groceries],
      [
        makeDeposit("2026-01-05", 300),
        makeGoalPurchase("groceries", "2026-01-10", 400),
        makeDeposit("2026-01-15", 500),
      ],
    );
    expect({ funded, owed, unassigned }).toEqual({
      funded: { groceries: 700 },
      owed: {},
      unassigned: 100,
    });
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
