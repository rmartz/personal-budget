import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { compareLedgerTransactions } from "@/lib/ledgers/transaction-order";

import { applyDepositSplit } from "./deposit-split";
import { applyExpenseDeduction } from "./expense-deduction";

export interface LedgerBalanceInput {
  cashCap: number | undefined;
  startingCashBalance?: number;
  startingInvestmentBalance?: number;
  transactions: BudgetLedgerTransaction[];
}

export interface LedgerBalanceResult {
  cashBalance: number;
  investmentBalance: number;
}

/**
 * Computes the cash and investment balance of a ledger by replaying its
 * transactions in `compareLedgerTransactions` order. Every transaction
 * passed in counts, including any dated after today.
 *
 * Deposits fill the cash portion up to the cash cap; any amount above the cap
 * overflows into the investment portion. Expenses deduct from cash first; when
 * cash is exhausted, the remainder deducts from investment.
 *
 * @param startingCashBalance - Initial cash balance before replaying
 *   transactions. Defaults to 0. Pass a non-zero value to continue from an
 *   arbitrary balance, e.g. when chaining multi-period calculations.
 * @param startingInvestmentBalance - Initial investment balance before
 *   replaying transactions. Defaults to 0. Pass a non-zero value to continue
 *   from an arbitrary balance, e.g. when chaining multi-period calculations.
 */
export function calculateLedgerBalance({
  cashCap,
  startingCashBalance = 0,
  startingInvestmentBalance = 0,
  transactions,
}: LedgerBalanceInput): LedgerBalanceResult {
  const sorted = [...transactions].sort(compareLedgerTransactions);

  return sorted.reduce<LedgerBalanceResult>(
    (balance, tx) => {
      if (tx.type === BudgetLedgerTransactionType.Deposit) {
        return applyDepositSplit({
          cashBalance: balance.cashBalance,
          cashCap,
          depositAmount: tx.amount,
          investmentBalance: balance.investmentBalance,
        });
      }
      const next = applyExpenseDeduction({
        cashBalance: balance.cashBalance,
        expenseAmount: tx.amount,
        investmentBalance: balance.investmentBalance,
      });
      return {
        cashBalance: Math.max(0, next.cashBalance),
        investmentBalance: Math.max(0, next.investmentBalance),
      };
    },
    {
      cashBalance: startingCashBalance,
      investmentBalance: startingInvestmentBalance,
    },
  );
}
