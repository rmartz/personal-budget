import { calendarDayMonth } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { isGoalTransfer } from "@/lib/ledgers/goal-purchase";
import { compareLedgerTransactions } from "@/lib/ledgers/transaction-order";

export interface MonthActivity {
  deposits: number;
  spending: number;
}

/**
 * The money that came in and went out in `month` (`YYYY-MM`). A starting
 * balance is money the ledger already had, and a moved goal's transfer only
 * moves money between ledgers, so neither counts.
 */
export function monthActivity(
  transactions: BudgetLedgerTransaction[],
  month: string,
): MonthActivity {
  let deposits = 0;
  let spending = 0;
  for (const tx of transactions) {
    if (calendarDayMonth(tx.date) !== month || isGoalTransfer(tx)) continue;
    if (tx.type === BudgetLedgerTransactionType.Expense) {
      spending += tx.amount;
    } else if (tx.kind !== "startingBalance") {
      deposits += tx.amount;
    }
  }
  return { deposits, spending };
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
