import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  isInvestmentMove,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/** Which way a transaction moved its Ledger's total. */
export type TransactionDirection = "in" | "moved" | "none" | "out";

/**
 * Which way a transaction moved its Ledger's total: a transfer between
 * Ledgers is out of one and into the other, and a starting balance is in,
 * unless the Ledger starts owing money (#1155). An
 * investment move (#1137) is `"moved"`, since the total stays the same. One
 * of $0, such as an empty starting balance, is `"none"`.
 */
export function transactionDirectionOf(
  tx: Pick<BudgetLedgerTransaction, "amount" | "kind" | "type">,
): TransactionDirection {
  if (isInvestmentMove(tx)) return "moved";
  if (tx.amount === 0) return "none";
  const isDeposit = tx.type === BudgetLedgerTransactionType.Deposit;
  return isDeposit === tx.amount > 0 ? "in" : "out";
}
