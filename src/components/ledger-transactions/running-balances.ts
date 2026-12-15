import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  balanceCents,
  groupLedgerDays,
} from "@/lib/reconciliation/ledger-balance";

export interface TransactionWithBalance extends BudgetLedgerTransaction {
  /**
   * The ledger's total balance at the end of the day, on the day's last row
   * only. Balances settle once per day, so there is no balance between two
   * transactions on the same day.
   */
  runningBalance: number | undefined;
}

/**
 * A ledger's transactions in display order, each day's last row carrying the
 * ledger's total balance at the end of that day. Nothing is clamped, so the
 * last row's balance is the ledger's total, overspent or not.
 */
export function computeRunningBalances(
  transactions: BudgetLedgerTransaction[],
): TransactionWithBalance[] {
  let balance = 0;
  return groupLedgerDays(transactions).flatMap((day) => {
    balance = balanceCents(balance + day.net);
    const endOfDay = balance;
    return day.transactions.map((tx, index) => ({
      ...tx,
      runningBalance:
        index === day.transactions.length - 1 ? endOfDay : undefined,
    }));
  });
}
