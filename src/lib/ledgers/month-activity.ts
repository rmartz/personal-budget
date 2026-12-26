import { calendarDayMonth } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { isGoalTransfer } from "@/lib/ledgers/goal-purchase";
import { compareLedgerTransactions } from "@/lib/ledgers/transaction-order";
import { balanceCents } from "@/lib/reconciliation/ledger-balance";

export interface MonthActivity {
  deposits: number;
  spending: number;
  /**
   * The net money moved in from (positive) or out to (negative) other
   * ledgers, such as a moved goal's funding; undefined in a month with no
   * transfer.
   */
  transfers?: number;
}

/**
 * The money that came in and went out in `month` (`YYYY-MM`). A starting
 * balance is money the ledger already had, so it counts nowhere. A moved
 * goal's transfer only moves money between ledgers, so it is neither a
 * deposit nor spending: it counts in `transfers`, which a single ledger's
 * figures need to add up to its balance change.
 */
export function monthActivity(
  transactions: BudgetLedgerTransaction[],
  month: string,
): MonthActivity {
  let deposits = 0;
  let spending = 0;
  let transfers: number | undefined;
  for (const tx of transactions) {
    if (calendarDayMonth(tx.date) !== month) continue;
    const isExpense = tx.type === BudgetLedgerTransactionType.Expense;
    if (isGoalTransfer(tx)) {
      transfers = (transfers ?? 0) + (isExpense ? -tx.amount : tx.amount);
    } else if (isExpense) {
      spending += tx.amount;
    } else if (tx.kind !== "startingBalance") {
      deposits += tx.amount;
    }
  }
  return transfers === undefined
    ? { deposits, spending }
    : { deposits, spending, transfers };
}

/**
 * The month's net change: money in less money out, plus transfers. Across
 * every ledger the transfers net to zero; for one ledger they make it equal
 * that ledger's change. In whole cents, so float dust never reads as -$0.00.
 * The Dashboard's Ledgers card and a Ledger's own page both show it (#1134).
 */
export function monthNet(activity: MonthActivity): number {
  return balanceCents(
    activity.deposits - activity.spending + (activity.transfers ?? 0),
  );
}

/** The `count` latest transactions, newest first, as the ledger page lists them. */
export function recentTransactions(
  transactions: BudgetLedgerTransaction[],
  count: number,
): BudgetLedgerTransaction[] {
  return transactions
    .toSorted((a, b) => compareLedgerTransactions(b, a))
    .slice(0, count);
}
