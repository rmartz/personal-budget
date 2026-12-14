import {
  type ReconciliationExpense,
  ReconciliationExpenseType,
} from "@/lib/firebase/schema/reconciliation-expenses";

type ExpenseAmounts = Record<string, number | undefined>;

/**
 * Whether /reconcile takes the expense's amount from the expense instead of
 * asking for it. One that isn't set aside needs no amount at all.
 */
export function hasFixedAmount(expense: ReconciliationExpense): boolean {
  return (
    expense.isFixed === true &&
    expense.type !== ReconciliationExpenseType.NotSetAside
  );
}

/** The amounts, with each fixed expense at its current amount. */
export function withFixedAmounts(
  amounts: ExpenseAmounts,
  expenses: ReconciliationExpense[],
): ExpenseAmounts {
  return {
    ...amounts,
    ...Object.fromEntries(
      expenses
        .filter(hasFixedAmount)
        .map(({ id, typicalAmount }) => [id, typicalAmount]),
    ),
  };
}

/** The amounts the user enters, without any of a fixed expense's. */
export function withoutFixedAmounts<T extends ExpenseAmounts>(
  amounts: T,
  expenses: ReconciliationExpense[],
): T {
  const fixedIds = new Set(expenses.filter(hasFixedAmount).map(({ id }) => id));
  return Object.fromEntries(
    Object.entries(amounts).filter(([id]) => !fixedIds.has(id)),
  ) as T;
}
