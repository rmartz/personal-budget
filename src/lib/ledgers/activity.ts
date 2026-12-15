import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/** A ledger's most recent transaction, as shown in the ledger list. */
export interface LedgerActivity {
  /** The transaction's calendar day, as `YYYY-MM-DD`. */
  date: CalendarDay;
  /** Signed: positive for a deposit, negative for an expense. */
  amount: number;
}

/**
 * Derive each ledger's latest activity from its transactions. Ledgers with no
 * transactions have no entry. Transactions on the same day go to the higher
 * id: push keys sort by creation time, making that the one entered last.
 */
export function latestActivityByLedger(
  transactions: BudgetLedgerTransaction[],
): Record<string, LedgerActivity> {
  const latest: Record<string, { id: string; activity: LedgerActivity }> = {};
  for (const tx of transactions) {
    const current = latest[tx.ledgerId];
    if (
      current &&
      (current.activity.date > tx.date ||
        (current.activity.date === tx.date && current.id > tx.id))
    ) {
      continue;
    }
    latest[tx.ledgerId] = {
      id: tx.id,
      activity: {
        date: tx.date,
        amount:
          tx.type === BudgetLedgerTransactionType.Deposit
            ? tx.amount
            : -tx.amount,
      },
    };
  }
  return Object.fromEntries(
    Object.entries(latest).map(([ledgerId, { activity }]) => [
      ledgerId,
      activity,
    ]),
  );
}
