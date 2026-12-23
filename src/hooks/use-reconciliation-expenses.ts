"use client";

import { useLiveBackedQuery } from "@/hooks/use-live-backed-query";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import {
  firebaseToReconciliationExpense,
  type ReconciliationExpense,
} from "@/lib/firebase/schema/reconciliation-expenses";
import { getReconciliationExpenses } from "@/services/reconciliation-expenses";

const NO_EXPENSES: ReconciliationExpense[] = [];

export function useReconciliationExpenses(uid: string) {
  const { data, isLoading, error } = useLiveBackedQuery({
    load: getReconciliationExpenses,
    parse: (snapshot) =>
      snapshot.exists()
        ? parseCollection(
            "reconciliationExpenses",
            snapshot.val(),
            firebaseToReconciliationExpense,
          )
        : NO_EXPENSES,
    path: uid ? `users/${uid}/reconciliationExpenses` : undefined,
    queryKey: ["reconciliationExpenses", uid],
  });

  return {
    error,
    isLoading,
    /** Undefined until the expenses load, so "none" can be told from that. */
    loadedExpenses: data,
    reconciliationExpenses: data ?? NO_EXPENSES,
  };
}
