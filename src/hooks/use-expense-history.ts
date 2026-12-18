"use client";

import { useQuery } from "@tanstack/react-query";

import {
  currentReconciliationMonth,
  shiftReconciliationMonth,
} from "@/lib/reconciliation/reconciliation-month";
import { getExpenseHistory } from "@/services/expense-history";

/**
 * What an expense cost in each of the past 12 months, ending with last month:
 * this month's reconciliation is still being entered. Loads nothing until
 * there is an expense, and loads again each time one is opened.
 */
export function useExpenseHistory(uid: string, expenseId: string | undefined) {
  const lastMonth = shiftReconciliationMonth(currentReconciliationMonth(), -1);
  const { data, isError } = useQuery({
    enabled: uid.length > 0 && expenseId !== undefined,
    queryFn: () =>
      expenseId === undefined ? null : getExpenseHistory(expenseId, lastMonth),
    queryKey: ["expense-history", uid, expenseId, lastMonth],
  });
  return {
    hasError: isError && !data,
    history: data ?? undefined,
  };
}
