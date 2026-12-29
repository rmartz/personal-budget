import { describe, expect, it } from "vitest";

import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { rewriteLedgerGoals } from "@/lib/goal-ledger-rewrite";

const stored = {
  trip: { name: "Trip", targetAmount: 3000, priority: 1, kind: "multi" },
  sofa: {
    name: "Sofa",
    targetAmount: 800,
    priority: 2,
    kind: "multi",
    closedAt: "2026-02-01",
    deletedAt: "2026-02-01",
    futureField: "kept",
  },
};

/** Rewrites `stored` with `change`, as of 2026-03-01. */
function rewrite(
  change: (goals: BudgetLedgerSavingsGoal[]) => BudgetLedgerSavingsGoal[],
  removedId?: string,
) {
  return rewriteLedgerGoals(
    stored,
    "ledger-1",
    change,
    "2026-03-01",
    removedId,
  );
}

describe("rewriteLedgerGoals — deleted goals", () => {
  it("never gives a deleted goal to the change", () => {
    let given: string[] = [];
    rewrite((goals) => {
      given = goals.map((goal) => goal.id);
      return goals;
    });
    expect(given).toEqual(["trip"]);
  });

  it("writes a deleted goal back as stored", () => {
    expect(rewrite((goals) => goals)?.["sofa"]).toEqual(stored.sofa);
  });

  it("declines to remove a goal deleted already", () => {
    expect(rewrite((goals) => goals, "sofa")).toBeUndefined();
  });
});

describe("rewriteLedgerGoals — closing purchase", () => {
  const closedByPurchase = {
    bike: {
      name: "Bike",
      targetAmount: 600,
      priority: 1,
      kind: "single",
      closedAt: "2026-02-01",
      purchases: { p1: { amount: 600, date: "2026-02-01" } },
    },
  };
  const reopened = rewriteLedgerGoals(
    closedByPurchase,
    "ledger-1",
    (goals) =>
      goals.map(({ closedAt: _closedAt, closedByPurchase: _by, ...g }) => g),
    "2026-03-01",
  );

  it("clears the purchase a goal closed on once it reopens", () => {
    expect(reopened?.["bike"]).not.toHaveProperty("closedByPurchase");
  });

  it("drops the legacy kind it was read from", () => {
    expect(reopened?.["bike"]).not.toHaveProperty("kind");
  });
});

describe("rewriteLedgerGoals — a Bill's nextDueOn (#1291)", () => {
  const storedBill = {
    bill: { nextDueOn: "2026-04-01" },
    cadence: { anchorOn: "2026-02-01", every: 1, unit: "month" },
    name: "Rent",
    periodAmount: 500,
    priority: 1,
    refills: true,
  };

  function rewriteBill(
    nextDueOn: string,
    cadence = storedBill.cadence,
  ): Record<string, unknown> {
    const goals = rewriteLedgerGoals(
      { rent: storedBill },
      "ledger-1",
      (current) =>
        current.map((goal) => ({
          ...goal,
          bill: { nextDueOn },
          cadence: cadence as BudgetLedgerSavingsGoal["cadence"],
        })),
      "2026-03-01",
    );
    return goals?.["rent"] as Record<string, unknown>;
  }

  it("keeps a later stored nextDueOn over a stale copy's", () => {
    expect(rewriteBill("2026-03-01")).toMatchObject({
      bill: { nextDueOn: "2026-04-01" },
    });
  });

  it("takes a new schedule's earlier nextDueOn", () => {
    const weekly = { anchorOn: "2026-03-02", every: 1, unit: "week" };
    expect(rewriteBill("2026-03-02", weekly)).toMatchObject({
      bill: { nextDueOn: "2026-03-02" },
    });
  });
});
