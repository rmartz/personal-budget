import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/** The budget picker an expense's edit dialog shows (#759). */
export interface BudgetChoice<T> {
  /** The budgets offered, or undefined when the expense can't take one. */
  budgets?: T[];
  /** The budget the expense was spent from, if it is offered. */
  initialBudgetId?: string;
}

/**
 * Only a plain expense, or one spent from an open budget, can change its
 * budget: a goal's purchase and a transfer keep their goal, and spending
 * from a deleted budget keeps its link.
 */
export function budgetChoiceFor<T extends { id: string }>(
  openBudgets: T[],
  transaction: BudgetLedgerTransaction,
): BudgetChoice<T> {
  const { goalId } = transaction;
  const isPlainExpense =
    transaction.type === BudgetLedgerTransactionType.Expense &&
    transaction.transferId === undefined;
  const isOpenBudget = openBudgets.some((b) => b.id === goalId);
  if (!isPlainExpense || (goalId !== undefined && !isOpenBudget)) return {};
  return { budgets: openBudgets, initialBudgetId: goalId };
}
