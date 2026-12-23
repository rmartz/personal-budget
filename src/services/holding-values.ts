import { getDatabase, ref, remove, set } from "firebase/database";

import { getClientApp } from "@/lib/firebase/client";
import {
  holdingValueKey,
  holdingValueToFirebase,
} from "@/lib/firebase/schema/holding-values";

function db() {
  return getDatabase(getClientApp());
}

/**
 * Records a holding's value on a day (#1080), replacing any value already
 * entered for that holding that day. The other days' values stay as history.
 */
export async function recordHoldingValue(
  uid: string,
  {
    date,
    holdingId,
    value,
  }: { date: string; holdingId: string; value: number },
): Promise<void> {
  await set(
    ref(db(), `users/${uid}/holdingValues/${holdingValueKey(date, holdingId)}`),
    holdingValueToFirebase({ date, holdingId, recordedAt: new Date(), value }),
  );
}

export async function deleteHoldingValue(
  uid: string,
  id: string,
): Promise<void> {
  await remove(ref(db(), `users/${uid}/holdingValues/${id}`));
}
