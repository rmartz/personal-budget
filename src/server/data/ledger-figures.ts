import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayMonth,
  calendarDayNumber,
  firstCalendarDayOfMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  ledgerBillPayments,
  nearbyBillPayments,
} from "@/lib/reconciliation/bill-payments";
import { ledgerCounts } from "@/lib/reconciliation/ledger-counts";
import {
  isInMonthFigures,
  type MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";
import type { LedgersInMonth } from "@/lib/reconciliation/ledgers-in-month";
import { waitsForBalances } from "@/lib/reconciliation/waiting-transactions";
import { listCreditCards } from "@/server/data/credit-cards";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllSavingsGoals } from "@/server/data/savings-goals";
import { listAllTransactions } from "@/server/data/transactions";

/**
 * Every ledger's cash and investment portions at the end of a month, plus that
 * month's investment target, and the month's Bill payments, held or
 * paid, from one read of the ledgers and one of all their transactions. The
 * two come together because the figures count exactly those payments as paid
 * (#1291), whether or not they have posted. Shared by the HTTP endpoint (UI)
 * and the month's outcome.
 * Reads ledger records with `listLedgerRecords`, never `listLedgers`, so
 * derived ledger fields can never add a second transactions read.
 *
 * `ledgers` is empty while no ledger has a transaction the month counts, other
 * than a Bill's payments, which are written ahead. A ledger nobody has used,
 * such as the default one, says nothing about how much to invest: counted, it
 * would make all the user's holdings look like a gain to sell. A ledger that
 * was used and spent down to zero does count.
 *
 * The current month counts other transactions posted by `postedThrough`: a
 * scheduled one counts from its date (#1157). A month that has ended is cut
 * at its end, as before.
 *
 * A deposit dated after the balances were entered stays scheduled until newer
 * ones are (#1359). Only the caller knows when that was, and it changes as a
 * balance is typed, so `enteredEarlier` has the counts for balances entered
 * before each deposit, and before the day after each Bill payment from before
 * the month (#1360), since the month before, the earliest a month's balances
 * can be entered. `countsOnEntryDay` picks from them.
 *
 * `nearbyBillPayments` are the ones due around the month, which it may hold too
 * (#1360). The figures count one from before the month in full only for
 * balances entered after its date, which are without it. For older ones the
 * month holds it, so its posting changes nothing: they count what its Ledger
 * covers on its due day (`coverEarlyBills`), and the rest never makes it sell.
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
  const billsInput = {
    cards,
    goals,
    ledgers,
    month: calendarDayMonth(bounds.start),
    transactions,
  };
  const billPayments = ledgerBillPayments(billsInput);
  const counting = {
    bounds,
    billPaymentIds: new Set(billPayments.map(({ id }) => id)),
    postedThrough,
  };
  const nearby = nearbyBillPayments(billsInput);
  // By payment, the first day a balance is entered without its money in it.
  const paidFrom = new Map(
    nearby
      .filter(({ due }) => due === "before")
      .map(({ date, id }) => [
        id,
        calendarDayFromNumber(calendarDayNumber(date) + 1),
      ]),
  );
  /**
   * For balances entered before a day, or for ones entered today. Those still
   * hold the payments from before the month that are due since.
   */
  const countsWith = (enteredBefore?: CalendarDay) => {
    const isEarly = (tx: BudgetLedgerTransaction) => {
      const day = paidFrom.get(tx.id);
      if (day === undefined) return false;
      return enteredBefore === undefined
        ? !isInMonthFigures(tx, counting)
        : day >= enteredBefore;
    };
    return ledgerCounts({
      ...counting,
      depositsBefore: enteredBefore,
      early: transactions.filter(isEarly),
      ledgers,
      transactions: transactions.filter((tx) => !isEarly(tx)),
    });
  };
  const earliestEntry = firstCalendarDayOfMonth(
    shiftIsoMonth(calendarDayMonth(bounds.start), -1),
  );
  const changeDays = new Set(
    transactions
      .filter((tx) => isInMonthFigures(tx, counting))
      .flatMap((tx) => {
        const day = waitsForBalances(tx) ? tx.date : paidFrom.get(tx.id);
        return day !== undefined && day > earliestEntry ? [day] : [];
      }),
  );
  return {
    billPayments,
    ...countsWith(),
    enteredEarlier: [...changeDays]
      .toSorted()
      .map((before) => ({ before, ...countsWith(before) })),
    nearbyBillPayments: nearby,
  };
}
