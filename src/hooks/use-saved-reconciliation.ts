"use client";

import { useQuery } from "@tanstack/react-query";

import { getReconciliation } from "@/services/reconciliations";

export function savedReconciliationQueryKey(uid: string, month: string) {
  return ["reconciliation", uid, month] as const;
}

/** The month's saved reconciliation; `data` is `undefined` if never saved. */
export function useSavedReconciliation(uid: string, month: string) {
  return useQuery({
    queryKey: savedReconciliationQueryKey(uid, month),
    // react-query rejects `undefined` query data, so a never-saved month is null.
    queryFn: async () => (await getReconciliation(month)) ?? null,
    select: (saved) => saved ?? undefined,
    enabled: uid.length > 0,
  });
}
