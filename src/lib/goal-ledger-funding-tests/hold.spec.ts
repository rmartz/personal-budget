import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeGoal,
  makeGoalPurchase,
} from "@/lib/goal-ledger-funding-tests/fixtures";

describe("computeLedgerGoalFunding — money held for overspending", () => {
  it("counts held money a closing gave back only once toward the deposit rate", () => {
    // Roof's closing gives back what it holds, and the hold keeps it for
    // deck's overspending; when the March 5 deposit frees it, it was counted
    // already, with the March 1 deposit it came from.
    const roof = makeGoal({
      id: "roof",
      priority: 1,
      targetAmount: 100,
      closedAt: "2026-03-03",
    });
    const deck = makeGoal({
      id: "deck",
      priority: 2,
      targetAmount: 1000,
      closedAt: "2026-03-03",
    });
    const { inflows } = computeLedgerGoalFunding(
      [roof, deck],
      [
        makeDeposit("2026-03-01", 70),
        makeGoalPurchase("deck", "2026-03-01", 300),
        makeGoalPurchase("deck", "2026-03-02", 25),
        makeDeposit("2026-03-05", 300),
      ],
    );
    const total = inflows.reduce((sum, inflow) => sum + inflow.amount, 0);
    expect(total).toBeCloseTo(370, 2);
  });

  it("lets no held money go on a day with no money and no repayment", () => {
    // A goal created and deleted on March 3 makes that a replay day with
    // nothing coming in; the held money stays as it was.
    const trip = makeGoal({
      id: "trip",
      priority: 1,
      targetAmount: 300,
      refills: true,
      closedAt: "2026-03-01",
    });
    const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 300 });
    const goals = [trip, roof];
    const transactions = [
      makeGoalPurchase("trip", "2026-03-01", 300),
      makeDeposit("2026-03-02", 300),
    ];
    const scratch = makeGoal({
      id: "scratch",
      priority: 3,
      createdAt: "2026-03-03",
      deletedAt: "2026-03-03",
    });
    const quiet = computeLedgerGoalFunding(goals, transactions);
    const withEventDay = computeLedgerGoalFunding(
      [...goals, scratch],
      transactions,
    );
    expect(withEventDay.unassigned).toBe(quiet.unassigned);
  });
});
