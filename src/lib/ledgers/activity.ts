import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  isInvestmentMove,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { compareLedgerTransactions } from "@/lib/ledgers/transaction-order";

/** A ledger's most recent activity (`isActivity`), as shown in the ledger list. */
export interface LedgerActivity {
  /** The transaction's calendar day, as `YYYY-MM-DD`. */
  date: CalendarDay;
  /** Signed: positive for a deposit, negative for an expense. */
  amount: number;
}

/**
 * Whether a transaction is activity: money that came into or went out of the
 * ledger. A starting balance is money the ledger already had, so it isn't
 * (#1152). Nor is a move between the ledger's cash and its investments
 * (#1137), which changes the split but not the total. A moved goal's transfer
 * is: money really left one ledger and reached another.
 */
export function isActivity(tx: BudgetLedgerTransaction): boolean {
  return tx.kind !== "startingBalance" && !isInvestmentMove(tx);
}

/**
 * Derive each ledger's latest activity from its transactions: the one that
 * sorts last in `compareLedgerTransactions` order among those that are
 * activity (`isActivity`), matching the top such row of the ledger's
 * transaction list, which lists newest first. A ledger with no activity has
 * no entry.
 */
export function latestActivityByLedger(
  transactions: BudgetLedgerTransaction[],
): Record<string, LedgerActivity> {
  const latest: Record<string, BudgetLedgerTransaction> = {};
  for (const tx of transactions) {
    if (!isActivity(tx)) continue;
    const current = latest[tx.ledgerId];
    if (!current || compareLedgerTransactions(tx, current) > 0) {
      latest[tx.ledgerId] = tx;
    }
  }
  return Object.fromEntries(
    Object.entries(latest).map(([ledgerId, tx]) => [
      ledgerId,
      {
        date: tx.date,
        amount:
          tx.type === BudgetLedgerTransactionType.Deposit
            ? tx.amount
            : -tx.amount,
      },
    ]),
  );
}
