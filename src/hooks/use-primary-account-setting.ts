"use client";

import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import { readPrimaryAccountId } from "@/lib/firebase/schema/user-settings";

/**
 * The Primary account the user chose on Accounts (#1212); undefined while
 * none is chosen, when Reconcile infers it.
 */
export function usePrimaryAccountSetting(uid: string) {
  const { data, isLoading, error } = useRealtimeSubscription(
    uid ? `users/${uid}/settings/primaryAccountId` : undefined,
    (snapshot) => readPrimaryAccountId(snapshot.val() as unknown),
  );

  return { chosenPrimaryAccountId: data, isLoading, error };
}
