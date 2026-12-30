import type { Reference } from "firebase-admin/database";

import {
  billHorizon,
  duePaymentWrites,
  writesPayments,
} from "@/lib/bills/due-payments";
import {
  type CalendarDay,
  isCalendarDay,
  latestTodayCalendarDay,
} from "@/lib/dates";
import { getAdminDatabase } from "@/lib/firebase/admin";
import { readOrReport } from "@/lib/firebase/read-or-report";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  parseCollection,
  storedCollection,
} from "@/lib/firebase/schema/parse-collection";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { dueDaysBetween } from "@/lib/schedule";

/**
 * Writes each Bill's payments as Ledger Expenses ahead of their due days,
 * through the end of next month (`billHorizon`), and moves each Bill's
 * `nextDueOn` past them (#1291, design section 2, `duePaymentWrites`). A
 * payment posts on its date as any scheduled transaction does (#1157), so
 * nothing has to run on the due day. With no daily job (#844), this is what
 * keeps payments written: it runs before every read of Ledger data and after
 * a Bill is saved. Safe to run any number of times, at once too: a payment
 * already written is left alone (`applyDueWrites`), a deleted one (a
 * skipped payment) isn't written again, because `nextDueOn` has moved on,
 * and a run that read a Bill before its schedule changed undoes nothing.
 * When nothing is due it reads only the Ledgers' records.
 */
export async function writeDueBills(
  uid: string,
  today: CalendarDay,
  now: Date = new Date(),
): Promise<void> {
  const root = getAdminDatabase().ref(`users/${uid}`);
  const snapshot = await root.child("budgetLedgerSavingsGoals").get();
  if (!snapshot.exists()) return;
  const ledgers = storedCollection("budgetLedgerSavingsGoals", snapshot.val());
  const bills = Object.entries(ledgers)
    .flatMap(([ledgerId, entries]) =>
      parseCollection(
        `budgetLedgerSavingsGoals/${ledgerId}`,
        entries,
        (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
      ),
    )
    .filter(writesPayments);
  // Payments are written a month ahead, so usually none is due: read no
  // transactions then.
  const horizon = billHorizon(today);
  if (!bills.some((bill) => (bill.bill?.nextDueOn ?? horizon) <= horizon))
    return;
  const ledgerIds = [
    ...new Set(
      bills
        .filter((bill) => (bill.bill?.nextDueOn ?? horizon) <= horizon)
        .map((bill) => bill.ledgerId),
    ),
  ];
  const stored = await Promise.all(
    ledgerIds.map(async (ledgerId) => {
      const path = `budgetLedgerTransactions/${ledgerId}`;
      const entries = storedCollection(
        path,
        (await root.child(path).get()).val() ?? {},
      );
      return {
        ids: new Set(Object.keys(entries)),
        ledgerId,
        transactions: parseCollection(path, entries, (id, entry) =>
          firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
        ),
      };
    }),
  );
  const writes = duePaymentWrites(
    bills,
    new Map(stored.map((ledger) => [ledger.ledgerId, ledger.transactions])),
    new Map(stored.map((ledger) => [ledger.ledgerId, ledger.ids])),
    today,
    now,
  );
  await applyDueWrites(
    root,
    writes,
    new Map(
      bills.map((bill) => [
        `budgetLedgerSavingsGoals/${bill.ledgerId}/${bill.id}/bill/nextDueOn`,
        bill.bill?.nextDueOn,
      ]),
    ),
  );
}

const isNextDuePath = (path: string) => path.endsWith("/bill/nextDueOn");

/** The Bill record a written payment at `path` (with `value`) belongs to. */
function billPathOf(path: string, value: unknown): string | undefined {
  const ledgerId = path.split("/")[1];
  const goalId =
    typeof value === "object" && value !== null
      ? (value as { goalId?: unknown }).goalId
      : undefined;
  return ledgerId === undefined || typeof goalId !== "string"
    ? undefined
    : `budgetLedgerSavingsGoals/${ledgerId}/${goalId}`;
}

/**
 * Applies `duePaymentWrites` so that concurrent runs (parallel reads, a Bill
 * save or edit) can neither duplicate nor overwrite anything: each payment is
 * created only if its key holds nothing, and only after every payment is in
 * does each `nextDueOn` move, and only from the value this run read
 * (`readNextDue`), never on a Bill deleted meanwhile. A run that fails part
 * way leaves `nextDueOn` where it was, so the next run writes what is
 * missing. When `nextDueOn` changed after this run read it (an edit gave the
 * Bill a new schedule, say), the payments it just created that the Bill's
 * schedule now has no due day for are removed again (`removeOffSchedule`).
 * One window is left: a Bill deleted between the read and the writes can
 * still get the payments of that run, which name it as a deleted record's
 * spending.
 *
 * The Admin SDK runs each update first on its cache, where an unwatched path
 * reads as null whatever is stored, and runs it again with what is stored
 * only if the first answer was written, not if it aborted. So no update
 * aborts on a null: a payment is written on one, and `nextDueOn` writes the
 * null back, which changes nothing if the path really is empty.
 */
async function applyDueWrites(
  root: Reference,
  writes: Record<string, unknown>,
  readNextDue: ReadonlyMap<string, string | undefined>,
): Promise<void> {
  const entries = Object.entries(writes);
  // Each Bill's payments this run created, by the Bill's record path.
  const created = new Map<string, { dueOn: unknown; path: string }[]>();
  await Promise.all(
    entries
      .filter(([path]) => !isNextDuePath(path))
      .map(async ([path, value]) => {
        const result = await root
          .child(path)
          .transaction((current: unknown) =>
            current === null ? value : undefined,
          );
        const billPath = billPathOf(path, value);
        if (!result.committed || billPath === undefined) return;
        const dueOn = (value as { billDueOn?: unknown }).billDueOn;
        created.set(billPath, [
          ...(created.get(billPath) ?? []),
          { dueOn, path },
        ]);
      }),
  );
  await Promise.all(
    entries
      .filter(([path]) => isNextDuePath(path))
      .map(async ([path, value]) => {
        const read = readNextDue.get(path);
        const result = await root
          .child(path)
          .transaction((current: unknown) =>
            current === null ? null : current === read ? value : undefined,
          );
        const billPath = path.slice(0, -"/bill/nextDueOn".length);
        if (!result.committed) {
          await removeOffSchedule(root, billPath, created.get(billPath) ?? []);
        }
      }),
  );
}

/**
 * Removes the payments a run created for the Bill at `billPath` whose due
 * day its schedule, as stored now, no longer has: a run that read the Bill
 * before an edit gave it a new schedule wrote them for the old one.
 */
async function removeOffSchedule(
  root: Reference,
  billPath: string,
  payments: readonly { dueOn: unknown; path: string }[],
): Promise<void> {
  if (payments.length === 0) return;
  const [, ledgerId, id] = billPath.split("/");
  if (ledgerId === undefined || id === undefined) return;
  const snapshot = await root.child(billPath).get();
  if (!snapshot.exists()) return;
  const bill = readOrReport(id, () =>
    firebaseToBudgetLedgerSavingsGoal(id, ledgerId, snapshot.val()),
  );
  const cadence = bill?.cadence;
  if (cadence === undefined) return;
  await Promise.all(
    payments
      .filter(
        ({ dueOn }) =>
          typeof dueOn !== "string" ||
          !isCalendarDay(dueOn) ||
          !dueDaysBetween(cadence, dueOn, dueOn).includes(dueOn),
      )
      .map(({ path }) => root.child(path).remove()),
  );
}

/**
 * `writeDueBills` before a server read of Ledger data (#1291): in every API
 * GET (`withIdentity`), every MCP tool call (`defineTool`) and
 * `closeEndedMonths`. The day is the latest it is anywhere: on the 1st, the
 * browser can already open a month further ahead than the server's own day
 * would write for. It never fails the read it runs before: an error is
 * logged and the read goes on.
 */
export async function writeDueBillsBeforeRead(
  uid: string,
  now: Date,
): Promise<void> {
  try {
    await writeDueBills(uid, latestTodayCalendarDay(now), now);
  } catch (error) {
    console.error(`Couldn't write the due Bills: ${String(error)}`);
  }
}
