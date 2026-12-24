import { getAdminDatabase } from "@/lib/firebase/admin";
import { readPrimaryAccountId } from "@/lib/firebase/schema/user-settings";

/**
 * The Primary account the user chose on Accounts (#1212), or undefined when
 * none is chosen and Reconcile infers it.
 */
export async function getChosenPrimaryAccountId(
  uid: string,
): Promise<string | undefined> {
  const snapshot = await getAdminDatabase()
    .ref(`users/${uid}/settings/primaryAccountId`)
    .get();
  return readPrimaryAccountId(snapshot.val() as unknown);
}
