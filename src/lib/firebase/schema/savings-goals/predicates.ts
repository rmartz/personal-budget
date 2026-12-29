import type {
  BudgetLedgerSavingsGoal,
  BudgetOnly,
  GoalOnly,
} from "@/lib/firebase/schema/savings-goals/types";

/** Whether the goal was deleted: kept only for its ledger's history. */
export function isGoalDeleted(
  goal: Pick<BudgetLedgerSavingsGoal, "deletedAt">,
) {
  return goal.deletedAt !== undefined;
}

/** Whether the goal is still open: taking funding and purchases. */
export function isGoalOpen(goal: Pick<BudgetLedgerSavingsGoal, "closedAt">) {
  return goal.closedAt === undefined;
}

/** Whether the goal is a budget: one that refills (`refills`). */
export function isBudget<T extends Pick<BudgetLedgerSavingsGoal, "refills">>(
  goal: T,
): goal is BudgetOnly<T> {
  return goal.refills === true;
}

/** Whether the goal is a goal proper, not a budget. */
export function isGoalNotBudget<
  T extends Pick<BudgetLedgerSavingsGoal, "refills">,
>(goal: T): goal is GoalOnly<T> {
  return goal.refills === undefined;
}

/**
 * Splits a ledger's records into its budgets and its goals proper, each typed
 * apart, so a goal list can't show a budget by accident (#759). Both are
 * stored together and share one priority order, so the replay takes them
 * whole; anything shown to the user is split first.
 */
export function splitBudgets<
  T extends Pick<BudgetLedgerSavingsGoal, "refills">,
>(records: readonly T[]): { budgets: BudgetOnly<T>[]; goals: GoalOnly<T>[] } {
  return {
    budgets: records.filter(isBudget),
    goals: records.filter(isGoalNotBudget),
  };
}

/** Whether the budget is a Bill (#1291): one with a `bill` part. */
export function isBill(goal: Pick<BudgetLedgerSavingsGoal, "bill">): boolean {
  return goal.bill !== undefined;
}
