import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

function typeRank(tx: BudgetLedgerTransaction): number {
  return tx.type === BudgetLedgerTransactionType.Deposit ? 0 : 1;
}

/**
 * The order a ledger's transactions replay and display in: by calendar day,
 * then deposits before expenses (so a same-day deposit funds a same-day
 * expense), then in the order they were entered. Push ids sort by creation
 * time, so the id gives the entry order.
 */
export function compareLedgerTransactions(
  a: BudgetLedgerTransaction,
  b: BudgetLedgerTransaction,
): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  const typeDiff = typeRank(a) - typeRank(b);
  if (typeDiff !== 0) return typeDiff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
