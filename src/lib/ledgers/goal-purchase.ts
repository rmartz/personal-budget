import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";

/**
 * Whether a transaction is an expense that bought one of the ledger's savings
 * goals. Goal funding's deposit rate leaves these out, so fulfilling goals
 * does not drag the projected rate toward zero; balances still count them.
 *
 * Transactions don't record their goal yet: #754 adds that link, and
 * whichever of #746 and #754 merges second makes this read it. Until then no
 * transaction is a goal purchase.
 */
export function isGoalPurchase(_tx: BudgetLedgerTransaction): boolean {
  return false;
}
