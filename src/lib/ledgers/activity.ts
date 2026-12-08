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
 * transactions have no entry. Transactions with an equal timestamp (e.g. two
 * entered for the same day) go to the higher id: push keys sort by creation
 * time, making that the one entered last. Transactions with an unparseable
 * date are ignored.
 */
export function latestActivityByLedger(
  transactions: BudgetLedgerTransaction[],
): Record<string, LedgerActivity> {
  const latest: Record<string, { id: string; activity: LedgerActivity }> = {};
  for (const tx of transactions) {
    const time = tx.date.getTime();
    if (Number.isNaN(time)) continue;
    const current = latest[tx.ledgerId];
    const currentTime = current?.activity.date.getTime();
    if (
      current &&
      currentTime !== undefined &&
      (currentTime > time || (currentTime === time && current.id > tx.id))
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
