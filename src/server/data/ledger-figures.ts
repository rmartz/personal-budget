import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import {
  ledgerBillPayments,
  type LedgerBillPayment,
} from "@/lib/reconciliation/bill-payments";
import {
  calculateLedgerMonthFigures,
  type LedgerMonthFigures,
  type MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";
import { listCreditCards } from "@/server/data/credit-cards";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllSavingsGoals } from "@/server/data/savings-goals";
import { listAllTransactions } from "@/server/data/transactions";

/** What a month's reconciliation takes from the ledgers. */
export interface MonthLedgerFigures {
  /** The Bill payments around the month (`ledgerBillPayments`, #1291). */
  billPayments: LedgerBillPayment[];
  ledgers: LedgerMonthFigures[];
}

/**
 * Every ledger's cash and investment portions at the end of a month, plus that
 * month's investment target, and the Bill payments around it, from one read
 * of the ledgers and one of all their transactions. The two come together so
 * a payment is never counted by one and not yet by the other. Shared by the
 * HTTP endpoint (UI) and the month's outcome.
 * Reads ledger records with `listLedgerRecords`, never `listLedgers`, so
 * derived ledger fields can never add a second transactions read.
 *
 * `ledgers` is empty while no ledger has a transaction dated by the month's
 * end. A ledger nobody has used, such as the default one, says nothing about
 * how much to invest: counted, it would make all the user's holdings look like
 * a gain to sell. A ledger that was used and spent down to zero does count.
 *
 * The current month counts transactions posted by `postedThrough`: a
 * scheduled one counts from its date (#1157). A month that has ended is cut
 * at its end, as before.
 */
export async function getMonthLedgerFigures(
  uid: string,
  bounds: MonthBounds,
  postedThrough: CalendarDay,
): Promise<MonthLedgerFigures> {
  const [cards, goals, ledgers, transactions] = await Promise.all([
    listCreditCards(uid),
    listAllSavingsGoals(uid),
    listLedgerRecords(uid),
    listAllTransactions(uid),
  ]);
  const isPosted = ({ date }: { date: CalendarDay }) =>
    date < bounds.end && date <= postedThrough;
  const ledgerIds = new Set(ledgers.map((ledger) => ledger.id));
  const hasBeenUsed = transactions.some(
    (tx) => ledgerIds.has(tx.ledgerId) && isPosted(tx),
  );
  return {
    billPayments: ledgerBillPayments({
      cards,
      goals,
      isPosted,
      ledgers,
      month: calendarDayMonth(bounds.start),
      transactions,
    }),
    ledgers: hasBeenUsed
      ? ledgers.map((ledger) =>
          calculateLedgerMonthFigures({
            bounds,
            ledger,
            postedThrough,
            transactions: transactions.filter(
              (tx) => tx.ledgerId === ledger.id,
            ),
          }),
        )
      : [],
  };
}
