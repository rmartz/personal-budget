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
 * `undefined` while loading or once `loadFailed`. `save` takes the month it
 * writes, so a dialog opened late in one month never writes the next.
 */
export function useMonthBalances(uid: string) {
  const queryClient = useQueryClient();
  const month = currentReconciliationMonth();
  const { data: reconciliation, error } = useStoredReconciliation(uid, month);

  const save = async (
    patchMonth: string,
    patch: ReconciliationPatch,
  ): Promise<void> => {
    await patchReconciliation(patchMonth, patch);
    // The month's own record is live; these summaries are loaded on request.
    void queryClient.invalidateQueries({ queryKey: ["reconciliation", uid] });
    void queryClient.invalidateQueries({
      queryKey: accountBalancesQueryKey(uid),
    });
    void queryClient.invalidateQueries({
      queryKey: ["investments-summary", uid],
    });
  };

  return {
    // A failed load still lets a balance be entered, starting blank.
    canUpdate: reconciliation !== undefined || error !== undefined,
    loadFailed: error !== undefined,
    month,
    reconciliation,
    save,
  };
}
