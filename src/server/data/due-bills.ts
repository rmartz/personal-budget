import { billHorizon, duePaymentWrites } from "@/lib/bills/due-payments";
import { type CalendarDay, serverPostedThroughDay } from "@/lib/dates";
import { getAdminDatabase } from "@/lib/firebase/admin";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  parseCollection,
  storedCollection,
} from "@/lib/firebase/schema/parse-collection";
import {
  firebaseToBudgetLedgerSavingsGoal,
  isBill,
} from "@/lib/firebase/schema/savings-goals";

/**
 * Writes each Bill's payments as Ledger Expenses ahead of their due days,
 * through the end of the month after `today`, and moves each Bill's
 * `nextDueOn` past them, in one multi-path update (#1291, design section 2,
 * `duePaymentWrites`). A payment posts on its date as any scheduled
 * transaction does (#1157), so nothing has to run on the due day. Safe to
 * run any number of times: a payment already written is left alone, and a
 * deleted one (a skipped payment) isn't written again, because `nextDueOn`
 * has moved on.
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
    .filter(isBill);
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
  if (Object.keys(writes).length > 0) await root.update(writes);
}

/**
 * The read backstop for `writeDueBills` (#1291): run where a server read
 * already closes ended months, so local and staging, which have no daily
 * job, keep their payments written. It never fails the read it runs before:
 * an error is logged and the read goes on.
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
