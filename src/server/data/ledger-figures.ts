import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import { ledgerBillPayments } from "@/lib/reconciliation/bill-payments";
import {
  calculateLedgerMonthFigures,
  isInMonthFigures,
  type MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";
import type { LedgersInMonth } from "@/lib/reconciliation/ledgers-in-month";
import { listCreditCards } from "@/server/data/credit-cards";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllSavingsGoals } from "@/server/data/savings-goals";
import { listAllTransactions } from "@/server/data/transactions";

/**
 * Every ledger's cash and investment portions at the end of a month, plus that
 * month's investment target, and the month's Bill payments that Everyday
 * holds, from one read of the ledgers and one of all their transactions. The
 * two come together because the figures count exactly those payments as paid
 * (#1291), whether or not they have posted. Shared by the
 * HTTP endpoint (UI) and the month's outcome.
 * Reads ledger records with `listLedgerRecords`, never `listLedgers`, so
 * derived ledger fields can never add a second transactions read.
 *
 * `ledgers` is empty while no ledger has a transaction dated by the month's
 * end. A ledger nobody has used, such as the default one, says nothing about
 * how much to invest: counted, it would make all the user's holdings look like
 * a gain to sell. A ledger that was used and spent down to zero does count.
 * A Bill's payments aren't use: they are written ahead, so a Bill added
 * before any deposit would otherwise do the same.
 *
 * The current month counts other transactions posted by `postedThrough`: a
 * scheduled one counts from its date (#1157). A month that has ended is cut
 * at its end, as before.
 */
export async function getMonthLedgerFigures(
  uid: string,
  bounds: MonthBounds,
  postedThrough: CalendarDay,
): Promise<LedgersInMonth> {
  const [cards, goals, ledgers, transactions] = await Promise.all([
    listCreditCards(uid),
    listAllSavingsGoals(uid),
    listLedgerRecords(uid),
    listAllTransactions(uid),
  ]);
  const billPayments = ledgerBillPayments({
    cards,
    goals,
    ledgers,
    month: calendarDayMonth(bounds.start),
    transactions,
  });
  const counting = {
    bounds,
    heldPaymentIds: new Set(billPayments.map(({ id }) => id)),
    postedThrough,
  };
  const ledgerIds = new Set(ledgers.map((ledger) => ledger.id));
  const hasBeenUsed = transactions.some(
    (tx) =>
      tx.billDueOn === undefined &&
      ledgerIds.has(tx.ledgerId) &&
      isInMonthFigures(tx, counting),
  );
  return {
    billPayments,
    ledgers: hasBeenUsed
      ? ledgers.map((ledger) =>
          calculateLedgerMonthFigures({
            ...counting,
            ledger,
            transactions: transactions.filter(
              (tx) => tx.ledgerId === ledger.id,
            ),
          }),
        )
      : [],
  };
}
