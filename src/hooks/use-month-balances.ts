"use client";

import { useQueryClient } from "@tanstack/react-query";

import { accountBalancesQueryKey } from "@/hooks/use-account-balances";
import { useStoredReconciliation } from "@/hooks/use-stored-reconciliation";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";
import { patchReconciliation } from "@/services/reconciliations";

/**
 * This month's stored balances, and a write for them outside Reconcile
 * (#993). The write is Reconcile's own PATCH, so both views read and replace
 * the same single value per account, card or holding; a month that has ended
 * refuses it (`MonthClosedError`), as it does on Reconcile.
 *
 * `reconciliation` is `null` when nothing is stored for the month yet, and
 * `undefined` while loading.
 */
export function useMonthBalances(uid: string) {
  const queryClient = useQueryClient();
  const month = currentReconciliationMonth();
  const { data: reconciliation } = useStoredReconciliation(uid, month);

  const save = async (patch: ReconciliationPatch): Promise<void> => {
    await patchReconciliation(month, patch);
    // The month's own record is live; these summaries are loaded on request.
    void queryClient.invalidateQueries({ queryKey: ["reconciliation", uid] });
    void queryClient.invalidateQueries({
      queryKey: accountBalancesQueryKey(uid),
    });
    void queryClient.invalidateQueries({
      queryKey: ["investments-summary", uid],
    });
  };

  return { month, reconciliation, save };
}

/** What `useMonthBalances` returns, for a section that shares the page's. */
export type MonthBalances = ReturnType<typeof useMonthBalances>;
