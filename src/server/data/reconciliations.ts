import { type CalendarDay, clampToTodaySomewhere } from "@/lib/calendar-day";
import { formatIsoTimestamp } from "@/lib/dates";
import { getAdminDatabase } from "@/lib/firebase/admin";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type ClosedMonth,
  closedMonthToFirebase,
} from "@/lib/firebase/schema/closed-months";
import { storedCollection } from "@/lib/firebase/schema/parse-collection";
import {
  firebaseToReconciliation,
  type Reconciliation,
} from "@/lib/firebase/schema/reconciliations";
import type { HoldingSnapshot } from "@/lib/reconciliation/current-allocation";
import {
  patchPaths,
  type ReconciliationPatch,
} from "@/lib/reconciliation/reconciliation-patch";
import { holdingValuePaths } from "@/server/data/holding-value-paths";

/**
 * Server-side reads and writes of monthly reconciliation inputs over the
 * Firebase Admin SDK, shared by the HTTP endpoint (UI) and, later, MCP tools.
 * Scoped to a `uid` derived once from a verified identity. `month` must be a
 * validated `YYYY-MM`.
 */

function reconciliationRef(uid: string, month: string) {
  return getAdminDatabase().ref(`users/${uid}/reconciliations/${month}`);
}

export async function getReconciliation(
  uid: string,
  month: string,
): Promise<Reconciliation | undefined> {
  const snapshot = await reconciliationRef(uid, month).get();
  return snapshot.exists()
    ? storedReconciliation(month, snapshot.val())
    : undefined;
}

/**
 * The months with a record that have no `closed` snapshot yet, in order. A
 * malformed record is skipped, so it is never closed over.
 */
export async function listOpenMonths(uid: string): Promise<Reconciliation[]> {
  const snapshot = await getAdminDatabase()
    .ref(`users/${uid}/reconciliations`)
    .get();
  if (!snapshot.exists()) return [];
  const records = storedCollection("reconciliations", snapshot.val());
  return Object.entries(records).flatMap(([key, value]) => {
    const stored = storedReconciliation(key, value);
    return stored === undefined ||
      stored.closed !== undefined ||
      stored.closedUnreadable === true
      ? []
      : [stored];
  });
}

/**
 * Writes the month's `closed` snapshot if it has none, in a transaction, so
 * two readers closing the month at once keep only the first. Never replaces
 * one: a closed month is not recomputed.
 */
export async function writeClosedMonth(
  uid: string,
  month: string,
  closed: ClosedMonth,
): Promise<void> {
  const value = closedMonthToFirebase(closed);
  await reconciliationRef(uid, month)
    .child("closed")
    .transaction((current: unknown) => (current === null ? value : undefined));
}

/**
 * The months from `first` to `last` that have a record, in order. A malformed
 * record is skipped.
 */
export async function listReconciliations(
  uid: string,
  first: string,
  last: string,
): Promise<Reconciliation[]> {
  const snapshot = await getAdminDatabase()
    .ref(`users/${uid}/reconciliations`)
    .orderByKey()
    .startAt(first)
    .endAt(last)
    .get();
  if (!snapshot.exists()) return [];
  const records = storedCollection("reconciliations", snapshot.val());
  return Object.entries(records).flatMap(
    ([key, value]) => storedReconciliation(key, value) ?? [],
  );
}

/**
 * The holding balances entered for each month up to `month`, partly entered
 * months included, skipping months without any.
 */
export async function listHoldingSnapshots(
  uid: string,
  month: string,
): Promise<HoldingSnapshot[]> {
  const snapshot = await getAdminDatabase()
    .ref(`users/${uid}/reconciliations`)
    .orderByKey()
    .endAt(month)
    .get();
  if (!snapshot.exists()) return [];
  const records = storedCollection("reconciliations", snapshot.val());
  return Object.entries(records).flatMap(([key, value]) => {
    const saved = storedReconciliation(key, value);
    return saved === undefined ||
      Object.keys(saved.holdingBalances).length === 0
      ? []
      : [{ holdingBalances: saved.holdingBalances, month: key }];
  });
}

// A malformed record reads as blank rather than locking the month behind an
// error. It stays blank until the record is cleared: writing single fields
// doesn't repair it.
function storedReconciliation(
  month: string,
  data: unknown,
): Reconciliation | undefined {
  return readOrReport(`reconciliations/${month}`, () =>
    firebaseToReconciliation(month, data),
  );
}

/**
 * Keeps the entry time of each balance in `month` saved before entry times
 * were stored (#1210). Such a balance counts from the month's `updatedAt`
 * (`balanceEntryTimes`), which the write about to happen moves on, so it is
 * fixed at the time it has now. Run before that write. Each time is set in a
 * transaction that leaves one already there, so a save racing this one keeps
 * the time it writes.
 */
export async function keepLegacyEntryTimes(
  uid: string,
  month: string,
): Promise<void> {
  const stored = await getReconciliation(uid, month);
  if (stored?.updatedAt === undefined) return;
  const at = formatIsoTimestamp(stored.updatedAt);
  const untimed = (
    field: "accountBalances" | "holdingBalances",
    balances: Record<string, number>,
    times: Record<string, Date> | undefined,
  ): string[] =>
    Object.keys(balances)
      .filter((id) => times?.[id] === undefined)
      .map((id) => `${field}UpdatedAt/${id}`);
  const paths = [
    ...untimed(
      "accountBalances",
      stored.accountBalances,
      stored.accountBalancesUpdatedAt,
    ),
    ...untimed(
      "holdingBalances",
      stored.holdingBalances,
      stored.holdingBalancesUpdatedAt,
    ),
  ];
  const monthRef = reconciliationRef(uid, month);
  await Promise.all(
    paths.map((path) =>
      monthRef.child(path).transaction((current: unknown) => current ?? at),
    ),
  );
}

/** The entry-time paths of the balances a patch sets or clears (#1210). */
function entryTimePaths(
  field: "accountBalances" | "holdingBalances",
  balances: Record<string, unknown> | undefined,
  at: Date,
): Record<string, string> {
  return Object.fromEntries(
    Object.keys(balances ?? {}).map((id) => [
      `${field}UpdatedAt/${id}`,
      formatIsoTimestamp(at),
    ]),
  );
}

/**
 * The entry-day paths of the cash balances a patch sets or clears (#1291):
 * the user's own day (`valuesDate`), kept to a day it is today somewhere. A
 * cleared balance has none, and one set with no day named counts from its
 * entry time (`cashEntryDays`).
 */
export function entryDayPaths(
  balances: Record<string, number | null> | undefined,
  day: CalendarDay | undefined,
  at: Date,
): Record<string, CalendarDay | null> {
  return Object.fromEntries(
    Object.entries(balances ?? {}).map(([id, balance]) => [
      `accountBalancesEnteredOn/${id}`,
      balance === null || day === undefined
        ? null
        : clampToTodaySomewhere(day, at),
    ]),
  );
}

/**
 * Writes the inputs named in `patch` to the month, as one multi-path update
 * stamped with `updatedAt`, and each cash-account or holding balance it sets
 * or clears with its `accountBalancesUpdatedAt` or `holdingBalancesUpdatedAt`
 * entry. Fields not named are left as they are, so the last
 * write to each field wins.
 */
export async function patchReconciliation(
  uid: string,
  month: string,
  patch: ReconciliationPatch,
  updatedAt: Date,
): Promise<void> {
  await keepLegacyEntryTimes(uid, month);
  const monthPaths = Object.fromEntries(
    Object.entries({
      ...patchPaths(patch),
      // A trade recorded after this is not yet in the balance (#1210).
      ...entryTimePaths("accountBalances", patch.accountBalances, updatedAt),
      ...entryDayPaths(patch.accountBalances, patch.valuesDate, updatedAt),
      ...entryTimePaths("holdingBalances", patch.holdingBalances, updatedAt),
      updatedAt: formatIsoTimestamp(updatedAt),
    }).map(([path, value]) => [`reconciliations/${month}/${path}`, value]),
  );
  // One update, so the month's balance and its value history never disagree.
  await getAdminDatabase()
    .ref(`users/${uid}`)
    .update({
      ...monthPaths,
      ...holdingValuePaths(month, patch, updatedAt),
    });
}
