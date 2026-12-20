import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { createSavingsGoal } from "@/services/savings-goals";

/** What the user enters for a budget (#759). */
export interface BudgetInput {
  name: string;
  /** What it refills to. */
  targetAmount: number;
}

/**
 * Creates a budget: a record stored with the ledger's goals that refills
 * (`refills`), last in their shared priority order. It is stored with `kind`
 * "multi", so a client from before budgets reads it as a multi-purchase goal.
 * Like a new goal, it takes funding from today on.
 */
export async function createBudget(
  uid: string,
  ledgerId: string,
  { name, targetAmount }: BudgetInput,
): Promise<BudgetLedgerSavingsGoal> {
  return createSavingsGoal(uid, ledgerId, {
    name,
    targetAmount,
    kind: "multi",
    purchases: [],
    refills: true,
  });
}
