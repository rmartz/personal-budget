"use client";

import {
  type BudgetLedgerTransaction,
  firebaseToBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";

import { useRealtimeSubscription } from "./use-realtime-subscription";

const NO_TRANSACTIONS: BudgetLedgerTransaction[] = [];

/** Every ledger's transactions, flattened; each carries its `ledgerId`. */
export function useAllLedgerTransactions(uid: string) {
  const { data, isLoading, error } = useRealtimeSubscription(
    uid ? `users/${uid}/budgetLedgerTransactions` : undefined,
    (snapshot) =>
      snapshot.exists()
        ? Object.entries(
            snapshot.val() as Record<string, Record<string, unknown>>,
          ).flatMap(([ledgerId, entries]) =>
            parseCollection(entries, (id, entry) =>
              firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
            ),
          )
        : NO_TRANSACTIONS,
  );

  return { transactions: data ?? NO_TRANSACTIONS, isLoading, error };
}
