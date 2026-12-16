"use client";

import { useQuery } from "@tanstack/react-query";

import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import { getReconciliation } from "@/services/reconciliations";

/**
 * Asks the server to close every month that has ended, which it does on any
 * read of a month. /reconcile reads months through a live subscription, so it
 * reads once through the server on load, and again for `pendingMonth`: a
 * month shown as ended whose `closed` snapshot hasn't arrived yet. The
 * snapshot then arrives through the subscription. If the server read it back
 * without one (its clock says the month hasn't ended), it is `stillOpen`.
 */
export function useCloseEndedMonths(
  uid: string,
  pendingMonth: string | undefined,
) {
  const query = useQuery({
    enabled: uid.length > 0,
    queryFn: () =>
      getReconciliation(pendingMonth ?? currentReconciliationMonth()),
    queryKey: ["close-ended-months", uid, pendingMonth ?? "on-load"],
    staleTime: Infinity,
  });
  return {
    error: query.error ?? undefined,
    stillOpen:
      pendingMonth !== undefined &&
      query.isSuccess &&
      query.data?.closed === undefined,
  };
}
