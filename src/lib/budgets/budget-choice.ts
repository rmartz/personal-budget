import {
  type BudgetLedgerTransaction,
  isPlainExpense,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
} from "@/lib/firebase/schema/savings-goals";

/**
 * The open budgets an expense may be spent from: all but the Bills, which
 * only their own payments spend from (#1291, design section 10).
 */
export function spendTargets<T extends Pick<BudgetLedgerSavingsGoal, "bill">>(
  openBudgets: readonly T[],
): T[] {
  return openBudgets.filter((budget) => !isBill(budget));
}

/** The budget picker an expense's edit dialog shows (#759). */
export interface BudgetChoice<T> {
  /** The budgets offered, or undefined when the expense can't take one. */
  budgets?: T[];
  /**
   * The goal or budget the expense names, if any, whether or not a picker is
   * offered: it never changes as budgets load, so the dialog's form isn't
   * reset under the user's typing.
   */
  initialBudgetId?: string;
}

/**
 * Only a plain expense, or one spent from an open budget, can change its
 * budget: a goal's purchase and a transfer keep their goal, and spending
 * from a deleted budget keeps its link. `openBudgets` is undefined while
 * budgets load or failed to: no picker is offered then.
 */
export function budgetChoiceFor<T extends { id: string }>(
  openBudgets: T[] | undefined,
  transaction: BudgetLedgerTransaction,
): BudgetChoice<T> {
  const { goalId } = transaction;
  const offersPicker =
    openBudgets !== undefined &&
    isPlainExpense(transaction) &&
    // A Bill's payment stays on its Bill (#1291).
    transaction.billDueOn === undefined &&
    (goalId === undefined || openBudgets.some((b) => b.id === goalId));
  return offersPicker
    ? { budgets: openBudgets, initialBudgetId: goalId }
    : { initialBudgetId: goalId };
}
