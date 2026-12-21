"use client";

import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import {
  type BudgetLedgerTransaction,
  firebaseToBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { readCollection } from "@/lib/firebase/schema/parse-collection";

const NO_TRANSACTIONS: BudgetLedgerTransaction[] = [];

export function useTransactions(uid: string, ledgerId: string) {
  const { data, isLoading, error } = useRealtimeSubscription(
    uid && ledgerId
      ? `users/${uid}/budgetLedgerTransactions/${ledgerId}`
      : undefined,
    (snapshot) =>
      snapshot.exists()
        ? readCollection(
            `budgetLedgerTransactions/${ledgerId}`,
            snapshot.val(),
            (id, entry) =>
              firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
          )
        : { hasUnreadable: false, records: NO_TRANSACTIONS },
  );

  return {
    transactions: data?.records ?? NO_TRANSACTIONS,
    /** Some of the ledger's transactions couldn't be read, so the list is incomplete. */
    hasUnreadable: data?.hasUnreadable ?? false,
    isLoading,
    error,
  };
}
