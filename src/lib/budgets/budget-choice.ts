import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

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
  const isPlainExpense =
    transaction.type === BudgetLedgerTransactionType.Expense &&
    transaction.transferId === undefined;
  const offersPicker =
    openBudgets !== undefined &&
    isPlainExpense &&
    (goalId === undefined || openBudgets.some((b) => b.id === goalId));
  return offersPicker
    ? { budgets: openBudgets, initialBudgetId: goalId }
    : { initialBudgetId: goalId };
}
