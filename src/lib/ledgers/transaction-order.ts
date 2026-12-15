import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";

/**
 * The order a ledger's transactions replay and display in: by calendar day,
 * then in the order they were entered (`createdAt`), then by id so equal
 * timestamps still sort the same way every time. A transaction backdated to
 * an earlier day lands at the end of that day, after the ones entered before
 * it.
 */
export function compareLedgerTransactions(
  a: BudgetLedgerTransaction,
  b: BudgetLedgerTransaction,
): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  const entryDiff = a.createdAt.getTime() - b.createdAt.getTime();
  if (entryDiff !== 0) return entryDiff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
