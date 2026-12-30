import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { ledgerBillPayments } from "@/lib/reconciliation/bill-payments";
import {
  calculateLedgerMonthFigures,
  isInMonthFigures,
  type MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";
import type {
  LedgerCounts,
  LedgersInMonth,
} from "@/lib/reconciliation/ledgers-in-month";
import {
  scheduledDepositTotal,
  waitsForBalances,
} from "@/lib/reconciliation/scheduled-deposits";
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
 * before each deposit since the month before, the earliest a month's balances
 * can be entered. `countsOnEntryDay` picks from them.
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
    billPaymentIds: new Set(billPayments.map(({ id }) => id)),
    postedThrough,
  };
  const ledgerIds = new Set(ledgers.map((ledger) => ledger.id));
  const countsWith = (depositsBefore?: CalendarDay): LedgerCounts => {
    const isCounted = (tx: BudgetLedgerTransaction) =>
      isInMonthFigures(tx, { ...counting, depositsBefore });
    const hasBeenUsed = transactions.some(
      (tx) =>
        tx.billDueOn === undefined &&
        ledgerIds.has(tx.ledgerId) &&
        isCounted(tx),
    );
    return {
      ledgers: hasBeenUsed
        ? ledgers.map((ledger) =>
            calculateLedgerMonthFigures({
              ...counting,
              depositsBefore,
              ledger,
              transactions: transactions.filter(
                (tx) => tx.ledgerId === ledger.id,
              ),
            }),
          )
        : [],
      scheduledDeposits: scheduledDepositTotal({
        end: bounds.end,
        isCounted,
        ledgers,
        transactions,
      }),
    };
  };
  const earliestEntry = firstCalendarDayOfMonth(
    shiftIsoMonth(calendarDayMonth(bounds.start), -1),
  );
  const depositDays = new Set(
    transactions
      .filter(
        (tx) =>
          tx.date > earliestEntry &&
          waitsForBalances(tx) &&
          isInMonthFigures(tx, counting),
      )
      .map(({ date }) => date),
  );
  return {
    billPayments,
    ...countsWith(),
    enteredEarlier: [...depositDays]
      .toSorted()
      .map((before) => ({ before, ...countsWith(before) })),
  };
}
