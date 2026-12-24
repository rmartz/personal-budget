"use client";

import { useLiveBackedQuery } from "@/hooks/use-live-backed-query";
import { parseAccounts } from "@/lib/accounts/account-order";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { getReconciliationAccounts } from "@/services/reconciliation-accounts";

const NO_ACCOUNTS: ReconciliationAccount[] = [];

export function useReconciliationAccounts(uid: string) {
  const { data, isLoading, error } = useLiveBackedQuery({
    load: getReconciliationAccounts,
    parse: (snapshot) =>
      snapshot.exists() ? parseAccounts(snapshot.val()) : NO_ACCOUNTS,
    path: uid ? `users/${uid}/reconciliationAccounts` : undefined,
    queryKey: ["reconciliationAccounts", uid],
  });

  return {
    error,
    isLoading,
    /** Undefined until the accounts load, so "none" can be told from that. */
    loadedAccounts: data,
    reconciliationAccounts: data ?? NO_ACCOUNTS,
  };
}
