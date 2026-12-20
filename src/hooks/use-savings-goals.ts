"use client";

import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import { readCollection } from "@/lib/firebase/schema/parse-collection";
import {
  type BudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";

const NO_GOALS: BudgetLedgerSavingsGoal[] = [];

export function useSavingsGoals(uid: string, ledgerId: string) {
  const { data, isLoading, error } = useRealtimeSubscription(
    uid && ledgerId
      ? `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}`
      : undefined,
    (snapshot) =>
      snapshot.exists()
        ? readCollection(
            `budgetLedgerSavingsGoals/${ledgerId}`,
            snapshot.val(),
            (id, entry) =>
              firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
          )
        : { hasUnreadable: false, records: NO_GOALS },
  );

  return {
    savingsGoals: data?.records ?? NO_GOALS,
    /** Some of the ledger's goals couldn't be read, so the list is incomplete. */
    hasUnreadable: data?.hasUnreadable ?? false,
    isLoading,
    error,
  };
}
