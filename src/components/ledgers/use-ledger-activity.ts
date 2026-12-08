"use client";

import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";

import { latestActivityByLedger, type LedgerActivity } from "./ledger-activity";

const NO_ACTIVITY: Record<string, LedgerActivity> = {};

/**
 * Subscribes to every ledger's transactions for `uid` and returns each
 * ledger's latest activity, keyed by ledger id.
 */
export function useLedgerActivity(uid: string) {
  const { data } = useRealtimeSubscription(
    uid ? `users/${uid}/budgetLedgerTransactions` : undefined,
    (snapshot) =>
      snapshot.exists()
        ? latestActivityByLedger(
            Object.entries(
              snapshot.val() as Record<string, Record<string, unknown>>,
            ).flatMap(([ledgerId, entries]) =>
              parseCollection(entries, (id, entry) =>
                firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
              ),
            ),
          )
        : NO_ACTIVITY,
  );

  return data ?? NO_ACTIVITY;
}
