import {
  budgetOpeningAmount,
  capBelowMonthly,
} from "@/lib/budgets/budget-opening";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { createSavingsGoal } from "@/services/savings-goals";

/** What the user enters for a budget (#759). */
export interface BudgetInput {
  name: string;
  /**
   * Its cap: the most it holds, available and collected together. Absent
   * for no cap (#1082): it then collects its monthly amount every month.
   */
  targetAmount?: number;
  /** What it collects from deposits each month, for spending the next. */
  monthlyAmount: number;
}

/**
 * Creates a budget: a record stored with the ledger's goals that refills
 * (`refills`) by collecting up to its monthly amount from each month's
 * deposits, ahead of the goals, last in their shared priority order.
 * Like a new goal, it takes funding from today on. It starts funded for its
 * first month from the ledger's free money (#1068): it asks for its monthly
 * amount, at most its cap (`budgetOpeningAmount`), and the replay gives it
 * what the free money covers when it is created (`fixedOpenings`). Editing it
 * later never changes its opening.
 */
export async function createBudget(
  uid: string,
  ledgerId: string,
  { monthlyAmount, name, targetAmount }: BudgetInput,
): Promise<BudgetLedgerSavingsGoal> {
  if (capBelowMonthly({ monthlyAmount, targetAmount })) {
    throw new Error("A budget's cap can't be below its monthly amount");
  }
  return createSavingsGoal(uid, ledgerId, {
    name,
    ...(targetAmount !== undefined ? { targetAmount } : {}),
    monthlyAmount,
    openingAmount: budgetOpeningAmount({ monthlyAmount, targetAmount }),
    purchases: [],
    refills: true,
  });
}
