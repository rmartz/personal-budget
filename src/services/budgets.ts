import { budgetOpeningCost } from "@/lib/budgets/budget-opening";
import type { BudgetAmount } from "@/lib/budgets/budget-repeat";
import { todayCalendarDay } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { createSavingsGoal } from "@/services/savings-goals";

/**
 * What the user enters for a budget (#759): a monthly amount, with the longer
 * period it was typed for if any (#1392), or a cadence and an amount for each
 * of its periods (#1307).
 */
export type BudgetInput = {
  name: string;
  /**
   * Its carryover cap: the most unspent money it carries over from one
   * period to the next (#1156, #1307). Absent for no cap (#1082).
   */
  targetAmount?: number;
} & BudgetAmount;

/**
 * Creates a budget: a record stored with the ledger's goals that refills
 * (`refills`) by collecting up to its monthly amount from each month's
 * deposits, or what its cadence needs each month (#1307), ahead of the goals,
 * last in their shared priority order.
 * Like a new goal, it takes funding from today on. It starts funded for its
 * first month from the ledger's free money (#1068): it asks for all that month
 * needs, which its carryover cap doesn't limit (#1156), and the replay gives it
 * what the free money covers when it is created (`fixedOpenings`). Editing it
 * later never changes its opening.
 */
export async function createBudget(
  uid: string,
  ledgerId: string,
  { name, targetAmount, ...amount }: BudgetInput,
): Promise<BudgetLedgerSavingsGoal> {
  return createSavingsGoal(uid, ledgerId, {
    name,
    ...(targetAmount !== undefined ? { targetAmount } : {}),
    ...amount,
    openingAmount: budgetOpeningCost(amount, todayCalendarDay()),
    purchases: [],
    refills: true,
  });
}
