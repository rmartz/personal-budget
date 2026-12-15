import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/** The goal a ledger expense was a purchase for. */
export interface TransactionGoalLink {
  goalId: string;
  goalName: string;
}

/**
 * Maps each ledger transaction recorded as a goal purchase to its goal, keyed
 * by transaction id. Expenses entered directly in the ledger have no entry.
 */
export function transactionGoalLinks(
  goals: Pick<BudgetLedgerSavingsGoal, "id" | "name" | "purchases">[],
): Partial<Record<string, TransactionGoalLink>> {
  return Object.fromEntries(
    goals.flatMap((goal) =>
      goal.purchases.flatMap((purchase) =>
        purchase.transactionId === undefined
          ? []
          : [
              [
                purchase.transactionId,
                { goalId: goal.id, goalName: goal.name },
              ],
            ],
      ),
    ),
  );
}
