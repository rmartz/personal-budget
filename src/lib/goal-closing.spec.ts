import { describe, expect, it } from "vitest";

import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  closeGoalAmong,
  purchaseClosingDay,
  reopenGoalAmong,
} from "@/lib/goal-closing";

function makeGoal(
  overrides: Partial<BudgetLedgerSavingsGoal> = {},
): BudgetLedgerSavingsGoal {
  return {
    id: "goal-1",
    ledgerId: "ledger-1",
    name: "Goal",
    targetAmount: 1000,
    priority: 1,
    purchases: [],
    closedPeriods: [],
    ...overrides,
  };
}

function byId(goals: BudgetLedgerSavingsGoal[] | undefined, id: string) {
  const goal = goals?.find((g) => g.id === id);
  if (goal === undefined) throw new Error(`No goal ${id}`);
  return goal;
}

describe("closeGoalAmong", () => {
  const trip = makeGoal({
    id: "trip",
    priority: 1,
    purchases: [{ id: "p", amount: 400, date: "2026-03-09" }],
  });

  it("marks the goal closed on the given day", () => {
    const result = closeGoalAmong([trip], "trip", "2026-04-01");
    expect(byId(result, "trip").closedAt).toBe("2026-04-01");
  });

  it("leaves goals that are already closed as they were", () => {
    const done = makeGoal({ id: "done", closedAt: "2026-01-01", priority: 4 });
    const result = closeGoalAmong([trip, done], "trip", "2026-04-01");
    expect(byId(result, "done")).toEqual(done);
  });

  it("closes up the open goals' priorities", () => {
    const result = closeGoalAmong(
      [
        makeGoal({ id: "first", priority: 1 }),
        { ...trip, priority: 2 },
        makeGoal({ id: "later", priority: 3 }),
      ],
      "trip",
      "2026-04-01",
    );
    expect(byId(result, "later").priority).toBe(2);
  });

  // A new Bill goes first with priority 0 (#1291): undoing the closing puts
  // the goal back at this rank, not at its stored number.
  it("keeps its rank among the open records as its priority", () => {
    const result = closeGoalAmong(
      [
        makeGoal({ id: "bill", priority: 0 }),
        makeGoal({ id: "first", priority: 1 }),
        { ...trip, priority: 2 },
      ],
      "trip",
      "2026-04-01",
    );
    expect(byId(result, "trip").priority).toBe(3);
  });

  it("closes a goal no earlier than the day it was last reopened", () => {
    const reopened = makeGoal({
      closedPeriods: [{ closedAt: "2026-02-01", reopenedAt: "2026-03-01" }],
    });
    expect(
      byId(closeGoalAmong([reopened], "goal-1", "2026-01-15"), "goal-1")
        .closedAt,
    ).toBe("2026-03-01");
  });

  it("closes a goal no earlier than the day it was created", () => {
    const created = makeGoal({ createdAt: "2026-04-01" });
    expect(
      byId(closeGoalAmong([created], "goal-1", "2026-01-15"), "goal-1")
        .closedAt,
    ).toBe("2026-04-01");
  });

  it("refuses a goal that is already closed", () => {
    const closed = { ...trip, closedAt: "2026-02-01" };
    expect(closeGoalAmong([closed], "trip", "2026-04-01")).toBeUndefined();
  });

  it("refuses a goal that is not there", () => {
    expect(closeGoalAmong([trip], "missing", "2026-04-01")).toBeUndefined();
  });
});

describe("reopenGoalAmong", () => {
  const closed = makeGoal({
    id: "trip",
    priority: 1,
    closedAt: "2026-04-01",
  });

  it("clears the closing day", () => {
    const result = reopenGoalAmong([closed], "trip", "2026-05-10");
    expect("closedAt" in byId(result, "trip")).toBe(false);
  });

  it("keeps the days it was closed as a closed period", () => {
    const result = reopenGoalAmong([closed], "trip", "2026-05-10");
    expect(byId(result, "trip").closedPeriods).toEqual([
      { closedAt: "2026-04-01", reopenedAt: "2026-05-10" },
    ]);
  });

  it("adds to the closed periods it already had", () => {
    const earlier = { closedAt: "2026-01-01", reopenedAt: "2026-02-01" };
    const result = reopenGoalAmong(
      [{ ...closed, closedPeriods: [earlier] }],
      "trip",
      "2026-05-10",
    );
    expect(byId(result, "trip").closedPeriods).toHaveLength(2);
  });

  it("puts the goal after the ledger's open goals", () => {
    const result = reopenGoalAmong(
      [
        closed,
        makeGoal({ id: "a", priority: 1 }),
        makeGoal({ id: "b", priority: 2 }),
      ],
      "trip",
      "2026-05-10",
    );
    expect(byId(result, "trip").priority).toBe(3);
  });

  it("refuses a goal that is open", () => {
    expect(
      reopenGoalAmong([makeGoal({ id: "trip" })], "trip", "2026-05-10"),
    ).toBeUndefined();
  });
});

describe("purchaseClosingDay", () => {
  const bought = {
    kind: "single" as const,
    closedAt: "2026-03-09",
    purchases: { p1: { amount: 400, date: "2026-03-09" } },
  };

  it("follows the purchase to its new day", () => {
    expect(purchaseClosingDay(bought, "p1", "2026-03-12")).toBe("2026-03-12");
  });

  it("never moves the closing day before the goal was created", () => {
    expect(
      purchaseClosingDay(
        { ...bought, createdAt: "2026-03-01" },
        "p1",
        "2026-02-01",
      ),
    ).toBe("2026-03-01");
  });

  it("never moves the closing day before the goal last reopened", () => {
    expect(
      purchaseClosingDay(
        {
          ...bought,
          closedPeriods: {
            "2026-02-01": { closedAt: "2026-02-01", reopenedAt: "2026-03-01" },
          },
        },
        "p1",
        "2026-02-15",
      ),
    ).toBe("2026-03-01");
  });

  it("follows a backdated purchase that closed the goal on its creation day", () => {
    expect(
      purchaseClosingDay(
        {
          ...bought,
          createdAt: "2026-03-09",
          purchases: { p1: { amount: 400, date: "2026-03-01" } },
        },
        "p1",
        "2026-03-12",
      ),
    ).toBe("2026-03-12");
  });

  it("leaves a deleted goal's closing day where it was", () => {
    expect(
      purchaseClosingDay(
        { ...bought, deletedAt: "2026-04-01" },
        "p1",
        "2026-06-01",
      ),
    ).toBeUndefined();
  });

  it("leaves a goal closed by hand on another day", () => {
    expect(
      purchaseClosingDay(
        { ...bought, closedAt: "2026-03-20" },
        "p1",
        "2026-03-12",
      ),
    ).toBeUndefined();
  });
});

describe("purchaseClosingDay — a goal closed by a stored purchase", () => {
  const closed = {
    closedAt: "2026-03-10",
    closedByPurchase: "hotel",
    purchases: {
      airfare: { amount: 400, date: "2026-03-10" },
      hotel: { amount: 200, date: "2026-03-05" },
    },
  };

  it("keeps closing on its latest purchase when the closing one moves earlier", () => {
    expect(purchaseClosingDay(closed, "hotel", "2026-03-01")).toBe(
      "2026-03-10",
    );
  });

  it("follows the closing purchase past its other purchases", () => {
    expect(purchaseClosingDay(closed, "hotel", "2026-03-20")).toBe(
      "2026-03-20",
    );
  });

  it("follows its latest purchase when that one moves", () => {
    expect(purchaseClosingDay(closed, "airfare", "2026-03-15")).toBe(
      "2026-03-15",
    );
  });

  it("keeps a closing day set by hand", () => {
    expect(
      purchaseClosingDay(
        { ...closed, closedAt: "2026-03-30" },
        "hotel",
        "2026-03-20",
      ),
    ).toBeUndefined();
  });
});

describe("closeGoalAmong — by a purchase", () => {
  it("closes no earlier than the goal's latest purchase", () => {
    const goal = makeGoal({
      purchases: [
        { id: "airfare", amount: 400, date: "2026-03-10" },
        { id: "hotel", amount: 200, date: "2026-03-05" },
      ],
    });
    expect(
      closeGoalAmong([goal], goal.id, "2026-03-05", "hotel")?.[0]?.closedAt,
    ).toBe("2026-03-10");
  });
});

describe("closing a Bill (#1291)", () => {
  const bill = makeGoal({
    bill: { nextDueOn: "2026-04-01" },
    cadence: { anchorOn: "2026-04-01", every: 1, unit: "month" },
    periodAmount: 50,
    refills: true,
    targetAmount: undefined,
  });

  it("is refused: a Bill is deleted instead", () => {
    expect(closeGoalAmong([bill], bill.id, "2026-03-01")).toBeUndefined();
  });

  it("is never reopened", () => {
    const closed = { ...bill, closedAt: "2026-03-01" };
    expect(reopenGoalAmong([closed], bill.id, "2026-03-02")).toBeUndefined();
  });
});
