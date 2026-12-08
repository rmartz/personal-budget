"use client";

import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import {
  firebaseToReconciliationExpense,
  type ReconciliationExpense,
} from "@/lib/firebase/schema/reconciliation-expenses";
import { getReconciliationExpenses } from "@/services/reconciliation-expenses";

import { useLiveBackedQuery } from "./use-live-backed-query";

const NO_EXPENSES: ReconciliationExpense[] = [];

export function useReconciliationExpenses(uid: string) {
  const { data, isLoading, error } = useLiveBackedQuery({
    load: getReconciliationExpenses,
    parse: (snapshot) =>
      snapshot.exists()
        ? parseCollection(
            snapshot.val() as Record<string, unknown>,
            firebaseToReconciliationExpense,
          )
        : NO_EXPENSES,
    path: uid ? `users/${uid}/reconciliationExpenses` : undefined,
    queryKey: ["reconciliationExpenses", uid],
  });

  return { reconciliationExpenses: data ?? NO_EXPENSES, isLoading, error };
}
