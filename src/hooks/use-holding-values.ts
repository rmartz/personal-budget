"use client";

import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import {
  firebaseToHoldingValue,
  type HoldingValue,
} from "@/lib/firebase/schema/holding-values";
import { readCollection } from "@/lib/firebase/schema/parse-collection";

interface HoldingValuesRead {
  /** Some stored values couldn't be read, so `values` leaves them out. */
  hasUnreadable: boolean;
  values: HoldingValue[];
}

const NOTHING_READ: HoldingValuesRead = { hasUnreadable: false, values: [] };

function readValues(value: unknown): HoldingValuesRead {
  const { hasUnreadable, records } = readCollection(
    "holdingValues",
    value,
    firebaseToHoldingValue,
  );
  return { hasUnreadable, values: records };
}

/** Every holding value the user entered (#1080), kept up to date. */
export function useHoldingValues(uid: string) {
  const { data, isLoading, error } = useRealtimeSubscription(
    uid ? `users/${uid}/holdingValues` : undefined,
    (snapshot) =>
      snapshot.exists() ? readValues(snapshot.val()) : NOTHING_READ,
  );

  return { ...(data ?? NOTHING_READ), isLoading, error };
}
