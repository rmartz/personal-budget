import {
  DATA_EXPORT_FORMAT,
  DATA_EXPORT_VERSION,
  type DataExport,
} from "@/lib/data-export/format";
import { formatIsoTimestamp } from "@/lib/dates";
import { getAdminDatabase } from "@/lib/firebase/admin";
import type { StoredUserData } from "@/lib/user-data";

/**
 * Whole-account data access over the Admin SDK, which bypasses the security
 * rules, so the uid is the only thing standing between a caller and another
 * user's data. It always comes from a verified identity, and is checked here
 * too: an empty uid would address `users/` itself, every user at once.
 */

const UNSAFE_KEY_CHARACTERS = /[.#$[\]/]/;

/** The path of the user's whole data tree, `users/${uid}`. */
export function userRootPath(uid: string): string {
  if (uid.length === 0 || UNSAFE_KEY_CHARACTERS.test(uid)) {
    throw new Error("Refusing a uid that is not a single database key");
  }
  return `users/${uid}`;
}

/** Everything stored under `users/${uid}`, raw, as a downloadable export. */
export async function exportUserData(
  uid: string,
  now: Date,
): Promise<DataExport> {
  const snapshot = await getAdminDatabase().ref(userRootPath(uid)).get();
  const data = (snapshot.val() ?? {}) as StoredUserData;
  return {
    format: DATA_EXPORT_FORMAT,
    version: DATA_EXPORT_VERSION,
    exportedAt: formatIsoTimestamp(now),
    data,
  };
}
