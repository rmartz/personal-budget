"use client";

import { useQueryClient } from "@tanstack/react-query";

import { accountBalancesQueryKey } from "@/hooks/use-account-balances";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";
import { patchReconciliation } from "@/services/reconciliations";

/**
 * Saves balances entered outside Reconcile (#993) through Reconcile's own
 * PATCH, so each replaces the month's single stored value exactly as if typed
 * there. Throws `MonthClosedError` once the month has closed. The figures
 * derived from the balances are then refreshed in place.
 */
export function useUpdateMonthBalance(uid: string) {
  const queryClient = useQueryClient();
  return async (month: string, patch: ReconciliationPatch) => {
    await patchReconciliation(month, patch);
    void queryClient.invalidateQueries({ queryKey: ["reconciliation", uid] });
    void queryClient.invalidateQueries({
      queryKey: accountBalancesQueryKey(uid),
    });
    void queryClient.invalidateQueries({
      queryKey: ["investments-summary", uid],
    });
  };
}
