"use client";

import { useLiveBackedQuery } from "@/hooks/use-live-backed-query";
import { usePostedThroughDay } from "@/hooks/use-posted-through-day";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  firebaseToReconciliation,
  type Reconciliation,
} from "@/lib/firebase/schema/reconciliations";
import { getReconciliation } from "@/services/reconciliations";

// A malformed record reads as blank, as it does on the server, rather than
// locking the month behind an error.
function parseStored(month: string, data: unknown): Reconciliation | null {
  if (data === null) return null;
  return (
    readOrReport(`reconciliations/${month}`, () =>
      firebaseToReconciliation(month, data),
    ) ?? null
  );
}

/**
 * The month's stored inputs, kept current as they are written here or
 * elsewhere: `null` if none have been entered, `undefined` while loading.
 */
export function useStoredReconciliation(uid: string, month: string) {
  // The read sends the browser's today, which the server's outcome counts
  // transactions by (#1157). Only the stored inputs are kept, and they don't
  // depend on the day, so it isn't part of the key.
  const postedThrough = usePostedThroughDay();
  return useLiveBackedQuery({
    load: () => getReconciliation(month, postedThrough),
    parse: (snapshot) => parseStored(month, snapshot.val()),
    path: uid ? `users/${uid}/reconciliations/${month}` : undefined,
    queryKey: ["reconciliation", uid, month],
  });
}
