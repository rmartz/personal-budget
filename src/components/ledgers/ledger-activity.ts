import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/** A ledger's most recent transaction, as shown in the ledger list. */
export interface LedgerActivity {
  date: Date;
  /** Signed: positive for a deposit, negative for an expense. */
  amount: number;
}

/**
 * Derive each ledger's latest activity from its transactions. Ledgers with no
 * transactions have no entry.
 */
export function latestActivityByLedger(
  transactions: BudgetLedgerTransaction[],
): Record<string, LedgerActivity> {
  const latest: Record<string, LedgerActivity> = {};
  for (const tx of transactions) {
    const current = latest[tx.ledgerId];
    if (current && current.date.getTime() >= tx.date.getTime()) continue;
    latest[tx.ledgerId] = {
      date: tx.date,
      amount:
        tx.type === BudgetLedgerTransactionType.Deposit
          ? tx.amount
          : -tx.amount,
    };
  }
  return latest;
}
