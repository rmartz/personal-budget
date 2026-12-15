import { describe, expect, it } from "vitest";

import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

import {
  canSwitchGoalKind,
  closeGoalAmong,
  redistributeFunding,
  reopenGoalAmong,
} from "./goal-closing";

function makeGoal(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Goal",
    targetAmount: 1000,
    fundedAmount: 0,
    priority: 1,
    kind: "single",
    purchases: [],
    ...overrides,
  };
}

const noRandom = () => 0;

function byId(goals: BudgetLedgerSavingsGoal[] | undefined, id: string) {
  const goal = goals?.find((g) => g.id === id);
  if (goal === undefined) throw new Error(`No goal ${id}`);
  return goal;
}

describe("redistributeFunding", () => {
  it("splits the amount by priority, as a deposit would be", () => {
    const result = redistributeFunding(
      [
        makeGoal({ id: "a", priority: 1 }),
        makeGoal({ id: "b", priority: 2 }),
      ],
      300,
      noRandom,
    );
    expect(result).toEqual({ a: 200, b: 100 });
  });

  it("gives a goal no more than it needs to reach its target", () => {
    const result = redistributeFunding(
      [
        makeGoal({ id: "a", priority: 1, targetAmount: 50 }),
        makeGoal({ id: "b", priority: 2 }),
      ],
      300,
      noRandom,
    );
    expect(result).toEqual({ a: 50, b: 250 });
  });

  it("leaves out what no goal can take", () => {
    const result = redistributeFunding(
      [makeGoal({ id: "a", targetAmount: 120, fundedAmount: 100 })],
      300,
      noRandom,
    );
    expect(result).toEqual({ a: 20 });
  });

  it("gives nothing to a goal that is already fully funded", () => {
    const result = redistributeFunding(
      [makeGoal({ id: "a", targetAmount: 100, fundedAmount: 100 })],
      300,
      noRandom,
    );
    expect(result).toEqual({});
  });

  it("counts repaying a goal's overspending towards what it can take", () => {
    // $80 funded, $100 spent, $100 target: $20 repays the spending, so the
    // goal takes $20 to reach its target.
    const result = redistributeFunding(
      [
        makeGoal({
          id: "a",
          targetAmount: 100,
          fundedAmount: 80,
          purchases: [{ id: "p", amount: 100, date: "2026-03-01" }],
        }),
      ],
      300,
      noRandom,
    );
    expect(result).toEqual({ a: 20 });
  });

  it("gives every cent when the goals can take it all", () => {
    const result = redistributeFunding(
      [
        makeGoal({ id: "a", priority: 1 }),
        makeGoal({ id: "b", priority: 2 }),
        makeGoal({ id: "c", priority: 3 }),
      ],
      100,
      noRandom,
    );
    const total = Object.values(result).reduce((sum, v) => sum + v, 0);
    expect(Math.round(total * 100)).toBe(10000);
  });
});

describe("closeGoalAmong", () => {
  const trip = makeGoal({
    id: "trip",
    priority: 1,
    fundedAmount: 900,
    purchases: [{ id: "p", amount: 400, date: "2026-03-09" }],
  });

  it("marks the goal closed on the given day", () => {
    const result = closeGoalAmong([trip], "trip", "2026-04-01", noRandom);
    expect(byId(result, "trip").closedAt).toBe("2026-04-01");
  });

  it("keeps the goal funded only for what it spent", () => {
    const result = closeGoalAmong([trip], "trip", "2026-04-01", noRandom);
    expect(byId(result, "trip").fundedAmount).toBe(400);
  });

  it("leaves funding below what was spent as it was", () => {
    const overspent = makeGoal({
      id: "trip",
      fundedAmount: 100,
      purchases: [{ id: "p", amount: 400, date: "2026-03-09" }],
    });
    const result = closeGoalAmong([overspent], "trip", "2026-04-01", noRandom);
    expect(byId(result, "trip").fundedAmount).toBe(100);
  });

  it("gives the unspent funding to the ledger's open goals", () => {
    const buffer = makeGoal({ id: "buffer", priority: 2, targetAmount: 9000 });
    const result = closeGoalAmong(
      [trip, buffer],
      "trip",
      "2026-04-01",
      noRandom,
    );
    expect(byId(result, "buffer").fundedAmount).toBe(500);
  });

  it("gives nothing to goals that are already closed", () => {
    const done = makeGoal({ id: "done", closedAt: "2026-01-01", priority: 4 });
    const result = closeGoalAmong([trip, done], "trip", "2026-04-01", noRandom);
    expect(byId(result, "done")).toEqual(done);
  });

  it("closes up the open goals' priorities", () => {
    const later = makeGoal({ id: "later", priority: 3 });
    const result = closeGoalAmong(
      [makeGoal({ id: "first", priority: 1 }), trip, later].map((g) =>
        g.id === "trip" ? { ...g, priority: 2 } : g,
      ),
      "trip",
      "2026-04-01",
      noRandom,
    );
    expect(byId(result, "later").priority).toBe(2);
  });

  it("refuses a goal that is already closed", () => {
    const closed = { ...trip, closedAt: "2026-02-01" };
    expect(
      closeGoalAmong([closed], "trip", "2026-04-01", noRandom),
    ).toBeUndefined();
  });

  it("refuses a goal that is not there", () => {
    expect(
      closeGoalAmong([trip], "missing", "2026-04-01", noRandom),
    ).toBeUndefined();
  });
});

describe("reopenGoalAmong", () => {
  const closed = makeGoal({
    id: "trip",
    priority: 1,
    closedAt: "2026-04-01",
    fundedAmount: 400,
  });

  it("clears the closing day", () => {
    const result = reopenGoalAmong([closed], "trip");
    expect("closedAt" in byId(result, "trip")).toBe(false);
  });

  it("puts the goal after the ledger's open goals", () => {
    const result = reopenGoalAmong(
      [
        closed,
        makeGoal({ id: "a", priority: 1 }),
        makeGoal({ id: "b", priority: 2 }),
      ],
      "trip",
    );
    expect(byId(result, "trip").priority).toBe(3);
  });

  it("keeps the funding it closed with", () => {
    const result = reopenGoalAmong([closed], "trip");
    expect(byId(result, "trip").fundedAmount).toBe(400);
  });

  it("refuses a goal that is open", () => {
    expect(reopenGoalAmong([makeGoal({ id: "trip" })], "trip")).toBeUndefined();
  });
});

describe("canSwitchGoalKind", () => {
  const purchased = makeGoal({
    purchases: [{ id: "p", amount: 10, date: "2026-03-01" }],
  });

  it("lets a goal with purchases become multi-purchase", () => {
    expect(canSwitchGoalKind(purchased, "multi")).toBe(true);
  });

  it("refuses single-purchase to a goal with purchases", () => {
    expect(canSwitchGoalKind(purchased, "single")).toBe(false);
  });

  it("lets a goal without purchases become single-purchase", () => {
    expect(canSwitchGoalKind(makeGoal(), "single")).toBe(true);
  });
});
