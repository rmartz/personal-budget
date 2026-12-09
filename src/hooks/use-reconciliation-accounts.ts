"use client";

import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import {
  firebaseToReconciliationAccount,
  type ReconciliationAccount,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { getReconciliationAccounts } from "@/services/reconciliation-accounts";

import { useLiveBackedQuery } from "./use-live-backed-query";

const NO_ACCOUNTS: ReconciliationAccount[] = [];

export function useReconciliationAccounts(uid: string) {
  const { data, isLoading, error } = useLiveBackedQuery({
    load: getReconciliationAccounts,
    parse: (snapshot) =>
      snapshot.exists()
        ? parseCollection(
            snapshot.val() as Record<string, unknown>,
            firebaseToReconciliationAccount,
          )
        : NO_ACCOUNTS,
    path: uid ? `users/${uid}/reconciliationAccounts` : undefined,
    queryKey: ["reconciliationAccounts", uid],
  });

  return { reconciliationAccounts: data ?? NO_ACCOUNTS, isLoading, error };
}
