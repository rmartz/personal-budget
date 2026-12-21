import { describe, expect, it } from "vitest";

import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  makeDeposit,
  makeEarmark,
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

  it("never counts an earmark's rest held and let go the same day", () => {
    // Tires is full, so both March 10 earmarks for it pass on as rests: the
    // 09:00 one is mostly held for trip's $60, and the 11:00 one frees it.
    // Neither counts toward the rate, so only the January deposit does.
    const day = "2026-03-10";
    const at = (time: string) => new Date(`${day}T${time}:00.000Z`);
    const tires = makeGoal({ id: "tires", priority: 4, targetAmount: 10 });
    const trip = makeGoal({
      id: "trip",
      priority: 2,
      targetAmount: 100,
      closedAt: "2026-01-03",
    });
    const roof = makeGoal({
      id: "roof",
      priority: 1,
      targetAmount: 1000,
      createdAt: "2026-02-01",
    });
    const deck = makeGoal({
      id: "deck",
      priority: 3,
      targetAmount: 1000,
      createdAt: day,
      createdAtTime: at("10:00").toISOString(),
    });
    const { inflows } = computeLedgerGoalFunding(
      [tires, trip, roof, deck],
      [
        makeEarmark("tires", "2026-01-01", 10),
        makeDeposit("2026-01-02", 100),
        makeGoalPurchase("trip", "2026-01-03", 160),
        makeEarmark("tires", day, 70, { createdAt: at("09:00") }),
        makeEarmark("tires", day, 200, { createdAt: at("11:00") }),
      ],
    );
    const total = inflows.reduce((sum, inflow) => sum + inflow.amount, 0);
    expect(total).toBeCloseTo(100, 2);
  });

  it("lets no held money go on a quiet day after a deletion settles a debt", () => {
    // Gone is deleted on March 3 still owing $1, which unassigned money
    // settles; nothing is repaid, so the event-only day on March 5 leaves
    // the held money as it was.
    const trip = makeGoal({
      id: "trip",
      priority: 1,
      targetAmount: 300,
      refills: true,
      closedAt: "2026-03-01",
    });
    const roof = makeGoal({ id: "roof", priority: 1, targetAmount: 300 });
    const gone = makeGoal({
      id: "gone",
      priority: 2,
      targetAmount: 50,
      closedAt: "2026-03-01",
      deletedAt: "2026-03-03",
    });
    const goals = [trip, roof, gone];
    const transactions = [
      makeGoalPurchase("trip", "2026-03-01", 300),
      makeGoalPurchase("gone", "2026-03-01", 1),
      makeDeposit("2026-03-02", 301),
    ];
    const scratch = makeGoal({
      id: "scratch",
      priority: 3,
      createdAt: "2026-03-05",
      deletedAt: "2026-03-05",
    });
    const quiet = computeLedgerGoalFunding(goals, transactions);
    const withEventDay = computeLedgerGoalFunding(
      [...goals, scratch],
      transactions,
    );
    expect(withEventDay.unassigned).toBe(quiet.unassigned);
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
