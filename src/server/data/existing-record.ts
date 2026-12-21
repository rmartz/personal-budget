import { getAdminDatabase } from "@/lib/firebase/admin";

/** The collections whose creates take a client-made key. */
export type KeyedCollection =
  "budgetLedgers" | "creditCards" | "reconciliationAccounts";

/**
 * What is stored at a create's client-made key: nothing, or the stored value
 * a first attempt already wrote there, for the caller to read with its
 * converter in `readOrReport`.
 */
export type ExistingRecord =
  { found: false } | { data: unknown; found: true; key: string };

/**
 * Looks for a record at `key` in the user's `collection`, before a create
 * writes there. A create sent again with the same key, after its response was
 * lost, then answers with the record instead of adding a second one, and a
 * key that names any existing record is never written over (#985). With no
 * key the create makes its own, so there is nothing to find.
 *
 * Two attempts sent at the same moment can both find nothing; both then write
 * the same record to the same key, so it is still added once.
 */
export async function findExistingRecord(
  uid: string,
  collection: KeyedCollection,
  key: string | undefined,
): Promise<ExistingRecord> {
  if (key === undefined) return { found: false };
  const snapshot = await getAdminDatabase()
    .ref(`users/${uid}/${collection}/${key}`)
    .get();
  return snapshot.exists()
    ? { data: snapshot.val() as unknown, found: true, key }
    : { found: false };
}
