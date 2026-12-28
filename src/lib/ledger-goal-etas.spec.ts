import { describe, expect, it } from "vitest";

import { goalDepositRate } from "@/lib/budgets/goal-deposit-rate";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { makeGoal } from "@/lib/goal-funding-tests/fixtures";
import { goalOwnEta } from "@/lib/goal-own-eta";
import { etaSortKey, ledgerGoalEtas } from "@/lib/ledger-goal-etas";

// Mid-June 2026, local time.
const REFERENCE = new Date(2026, 5, 15);
// May's $300 paycheck: $200 offered to goals, $100 to the budget.
const INFLOWS = [{ date: "2026-05-10", amount: 200 }];
const BUDGET_INFLOWS = [{ date: "2026-05-10", amount: 100 }];

function makeBudget(monthlyAmount: number): FundedBudget {
  return {
    ...makeGoal({ id: "fuel", targetAmount: 300 }),
    monthlyAmount,
    refills: true,
  };
}

describe("ledgerGoalEtas", () => {
  it("dates each open goal at what is left after the budgets", () => {
    const goal = makeGoal({ id: "trip", targetAmount: 400 });
    const etas = ledgerGoalEtas({
      budgetInflows: BUDGET_INFLOWS,
      budgets: [makeBudget(100)],
      inflows: INFLOWS,
      ledgerGoals: [goal],
      referenceDate: REFERENCE,
    });
    // $400 at $200 a month: two months from June.
    expect(etas.get("trip")).toEqual({
      kind: "eta",
      date: new Date(2026, 7, 1),
    });
  });

  it("gives the date a goal's page gives (`goalOwnEta`)", () => {
    const first = makeGoal({ id: "roof", priority: 1, targetAmount: 900 });
    const second = makeGoal({ id: "trip", priority: 2, targetAmount: 400 });
    const budgets = [makeBudget(100)];
    const ledgerGoals = [first, second];
    const etas = ledgerGoalEtas({
      budgetInflows: BUDGET_INFLOWS,
      budgets,
      inflows: INFLOWS,
      ledgerGoals,
      referenceDate: REFERENCE,
    });
    const monthlyAllocation = goalDepositRate(
      INFLOWS,
      BUDGET_INFLOWS,
      budgets,
      REFERENCE,
    );
    for (const goal of ledgerGoals) {
      expect(etas.get(goal.id)).toEqual(
        goalOwnEta({
          budgetInflows: BUDGET_INFLOWS,
          goal,
          inflows: INFLOWS,
          ledgerGoals,
          monthlyAllocation,
          referenceDate: REFERENCE,
        }),
      );
    }
  });

  it("has no date when the budgets take every deposit", () => {
    const goal = makeGoal({ id: "trip", targetAmount: 400 });
    const etas = ledgerGoalEtas({
      budgetInflows: [{ date: "2026-05-10", amount: 300 }],
      budgets: [makeBudget(300)],
      inflows: [],
      ledgerGoals: [goal],
      referenceDate: REFERENCE,
    });
    expect(etas.get("trip")).toEqual({ kind: "no-rate" });
  });

  it("reads a funded goal as funded, and leaves closed goals out", () => {
    const full = makeGoal({ id: "full", targetAmount: 100, fundedAmount: 100 });
    const closed = makeGoal({ id: "closed", closedAt: "2026-05-20" });
    const etas = ledgerGoalEtas({
      budgetInflows: [],
      budgets: [],
      inflows: INFLOWS,
      ledgerGoals: [full, closed],
      referenceDate: REFERENCE,
    });
    expect(etas.get("full")).toEqual({ kind: "funded" });
    expect(etas.has("closed")).toBe(false);
  });
});

describe("etaSortKey", () => {
  it("puts a funded goal first and a goal with no date last", () => {
    const keys = [
      etaSortKey({ kind: "no-rate" }),
      etaSortKey({ kind: "eta", date: new Date(2027, 0, 1) }),
      etaSortKey(undefined),
      etaSortKey({ kind: "funded" }),
      etaSortKey({ kind: "eta", date: new Date(2026, 8, 1) }),
    ];
    expect([...keys].sort((a, b) => a - b)).toEqual([
      -Infinity,
      new Date(2026, 8, 1).getTime(),
      new Date(2027, 0, 1).getTime(),
      Infinity,
      Infinity,
    ]);
  });
});
