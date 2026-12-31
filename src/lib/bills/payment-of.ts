import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";

/** Whether `tx` is a payment of the Bill `billId`. */
export function isPaymentOf(
  tx: Pick<BudgetLedgerTransaction, "billDueOn" | "goalId">,
  billId: string,
): boolean {
  return tx.billDueOn !== undefined && tx.goalId === billId;
}
