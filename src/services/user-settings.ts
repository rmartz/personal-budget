import { getDatabase, ref, update } from "firebase/database";

import { getClientApp } from "@/lib/firebase/client";
import {
  type UserSettings,
  userSettingsToFirebase,
} from "@/lib/firebase/schema/user-settings";

export async function updateUserSettings(
  uid: string,
  settings: Partial<UserSettings>,
): Promise<void> {
  await update(
    ref(getDatabase(getClientApp()), `users/${uid}/settings`),
    userSettingsToFirebase(settings),
  );
}

/**
 * Chooses the Primary account (#1212), or with `undefined` clears the choice
 * so Reconcile infers it again.
 */
export async function setPrimaryAccount(
  uid: string,
  accountId: string | undefined,
): Promise<void> {
  await update(ref(getDatabase(getClientApp()), `users/${uid}/settings`), {
    // RTDB deletes a key written as null.
    primaryAccountId: accountId ?? null,
  });
}
