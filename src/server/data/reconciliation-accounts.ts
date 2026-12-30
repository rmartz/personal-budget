import { z } from "zod";

import type { CalendarDay } from "@/lib/calendar-day";
import { formatIsoTimestamp } from "@/lib/dates";
import { getAdminDatabase } from "@/lib/firebase/admin";
import {
  type ReconciliationAccount,
  reconciliationAccountToFirebase,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { patchPaths } from "@/lib/reconciliation/reconciliation-patch";
import {
  entryDayPaths,
  entryTimePaths,
} from "@/server/data/balance-entry-paths";
import { keepLegacyEntryTimes } from "@/server/data/reconciliations";

/** An account's balance for a month that hasn't ended. */
export interface StartingBalance {
  amount: number;
  /** The user's own day (#1352). */
  enteredOn?: CalendarDay;
  /** A validated `YYYY-MM`. */
  month: string;
}

/**
 * Creates a cash account over the Firebase Admin SDK, scoped to a `uid` derived
 * from a verified identity. A starting balance is stored as the account's
 * entered balance in that month's reconciliation, in the same write, so there
 * is never an account without the balance it was created with. `now` stamps the
 * month's `updatedAt`. The account is added at `key`, a validated key the client
 * made, or at a new push key; a caller passing a key first checks nothing is
 * stored there (`findExistingRecord`).
 */
export async function createReconciliationAccount(
  uid: string,
  account: Omit<ReconciliationAccount, "id">,
  startingBalance: StartingBalance | undefined,
  now: Date,
  key?: string,
): Promise<ReconciliationAccount> {
  const userRef = getAdminDatabase().ref(`users/${uid}`);
  const id = key ?? userRef.child("reconciliationAccounts").push().key;
  if (!id) {
    throw new Error("Failed to generate reconciliation account key");
  }
  if (startingBalance !== undefined) {
    await keepLegacyEntryTimes(uid, startingBalance.month);
  }
  await userRef.update({
    [`reconciliationAccounts/${id}`]: reconciliationAccountToFirebase(account),
    ...(startingBalance !== undefined
      ? monthPaths(id, startingBalance, now)
      : {}),
  });
  return { id, ...account };
}

/**
 * The balance entered for the account in `month`, if there is one, so a
 * create sent again can be checked against the starting balance its first
 * attempt stored.
 */
export async function readEnteredBalance(
  uid: string,
  month: string,
  accountId: string,
): Promise<number | undefined> {
  const snapshot = await getAdminDatabase()
    .ref(`users/${uid}/reconciliations/${month}/accountBalances/${accountId}`)
    .get();
  // Only compared with a retried create's balance. An unreadable one can't
  // match, so the retry is refused (409 "changed") and nothing is written;
  // the month's own reads report it.
  const parsed = z.number().safeParse(snapshot.val());
  return parsed.success ? parsed.data : undefined;
}

// Single fields, so the month's other inputs are left as they are.
function monthPaths(
  accountId: string,
  { amount, enteredOn, month }: StartingBalance,
  now: Date,
): Record<string, unknown> {
  const accountBalances = { [accountId]: amount };
  return Object.fromEntries(
    Object.entries({
      ...patchPaths({ accountBalances }),
      // A trade recorded after this is not yet in the balance (#1210).
      ...entryTimePaths("accountBalances", accountBalances, now),
      ...entryDayPaths({ accountBalances, valuesDate: enteredOn }, now),
      updatedAt: formatIsoTimestamp(now),
    }).map(([path, value]) => [`reconciliations/${month}/${path}`, value]),
  );
}
