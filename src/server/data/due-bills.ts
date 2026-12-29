import type { Reference } from "firebase-admin/database";

import {
  billHorizon,
  duePaymentWrites,
  writesPayments,
} from "@/lib/bills/due-payments";
import { type CalendarDay, serverPostedThroughDay } from "@/lib/dates";
import { getAdminDatabase } from "@/lib/firebase/admin";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  parseCollection,
  storedCollection,
} from "@/lib/firebase/schema/parse-collection";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/**
 * Writes each Bill's payments as Ledger Expenses ahead of their due days,
 * through the end of the month after `today`, and moves each Bill's
 * `nextDueOn` past them (#1291, design section 2, `duePaymentWrites`). A
 * payment posts on its date as any scheduled transaction does (#1157), so
 * nothing has to run on the due day. With no daily job (#844), this is what
 * keeps payments written: it runs before every read of Ledger data and after
 * a Bill is saved. Safe to run any number of times, at once too: a payment
 * already written is left alone (`applyDueWrites`), and a deleted one (a
 * skipped payment) isn't written again, because `nextDueOn` has moved on.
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
  await applyDueWrites(root, writes);
}

const isNextDuePath = (path: string) => path.endsWith("/bill/nextDueOn");

/**
 * Applies `duePaymentWrites` so that concurrent runs (parallel reads, a Bill
 * save) can neither duplicate nor overwrite anything: each payment is created
 * only if its key holds nothing, and only after every payment is in does each
 * `nextDueOn` move, and only forward, and never on a Bill deleted meanwhile.
 * A run that fails part way leaves `nextDueOn` where it was, so the next run
 * writes what is missing. One window is left: a Bill deleted between the read
 * and the writes can still get the payments of that run, which name it as a
 * deleted record's spending.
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
): Promise<void> {
  const entries = Object.entries(writes);
  const create = (path: string, value: unknown) =>
    root
      .child(path)
      .transaction((current: unknown) =>
        current === null ? value : undefined,
      );
  const moveForward = (path: string, value: unknown) =>
    root
      .child(path)
      .transaction((current: unknown) =>
        current === null
          ? null
          : typeof current === "string" &&
              typeof value === "string" &&
              current < value
            ? value
            : undefined,
      );
  await Promise.all(
    entries
      .filter(([path]) => !isNextDuePath(path))
      .map(([path, value]) => create(path, value)),
  );
  await Promise.all(
    entries
      .filter(([path]) => isNextDuePath(path))
      .map(([path, value]) => moveForward(path, value)),
  );
}

/**
 * `writeDueBills` before a server read of Ledger data (#1291): in every API
 * GET (`withIdentity`), every MCP tool call (`defineTool`) and
 * `closeEndedMonths`. It never fails the read it runs before: an error is
 * logged and the read goes on.
 */
export async function writeDueBillsBeforeRead(
  uid: string,
  now: Date,
): Promise<void> {
  try {
    await writeDueBills(uid, serverPostedThroughDay(now), now);
  } catch (error) {
    console.error(`Couldn't write the due Bills: ${String(error)}`);
  }
}
