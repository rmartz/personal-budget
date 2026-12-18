"use client";

import { ExpenseHistoryDialogView } from "@/components/expenses/ExpenseHistoryDialog/ExpenseHistoryDialogView";
import { useExpenseHistory } from "@/hooks/use-expense-history";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";

export interface ExpenseHistoryDialogProps {
  /** The expense whose history is open, if any. */
  expense: ReconciliationExpense | undefined;
  onClose: () => void;
  uid: string;
}

/** What a recurring expense cost each month, from past reconciliations. */
export function ExpenseHistoryDialog({
  expense,
  onClose,
  uid,
}: ExpenseHistoryDialogProps) {
  const { hasError, history } = useExpenseHistory(uid, expense?.id);
  return (
    <ExpenseHistoryDialogView
      expense={expense}
      hasError={hasError}
      history={history}
      onClose={onClose}
    />
  );
}
