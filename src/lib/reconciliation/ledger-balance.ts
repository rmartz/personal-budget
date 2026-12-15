import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import { compareLedgerTransactions } from "@/lib/ledgers/transaction-order";

import { applyDepositSplit } from "./deposit-split";
import { applyExpenseDeduction } from "./expense-deduction";
import { toCents } from "./to-cents";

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

/** A ledger's transactions in replay order (`compareLedgerTransactions`). */
export function sortLedgerTransactions(
  transactions: BudgetLedgerTransaction[],
): BudgetLedgerTransaction[] {
  return [...transactions].sort(compareLedgerTransactions);
}

/**
 * Rounds to whole cents and turns -0 into 0, so float dust left by spending
 * exactly what was deposited never reads as overspent (or as "-$0.00").
 */
export function balanceCents(amount: number): number {
  return toCents(amount) || 0;
}

/**
 * Applies one transaction to a ledger's cash and investment balances, each
 * rounded to whole cents.
 */
export function applyLedgerTransaction(
  balance: LedgerBalanceResult,
  tx: BudgetLedgerTransaction,
  cashCap: number | undefined,
): LedgerBalanceResult {
  const next =
    tx.type === BudgetLedgerTransactionType.Deposit
      ? applyDepositSplit({ ...balance, cashCap, depositAmount: tx.amount })
      : applyExpenseDeduction({ ...balance, expenseAmount: tx.amount });
  return {
    cashBalance: balanceCents(next.cashBalance),
    investmentBalance: balanceCents(next.investmentBalance),
  };
}

/**
 * How far a ledger is overspent: the amount its cash is below zero, to the
 * cent, or 0 when it is not overspent.
 */
export function overspentAmount(cashBalance: number): number {
  return Math.max(0, -balanceCents(cashBalance));
}

/** Whether a ledger's cash is below zero, to the cent. */
export function isOverspent(cashBalance: number): boolean {
  return overspentAmount(cashBalance) > 0;
}

/**
 * Computes the cash and investment balance of a ledger by replaying its
 * transactions in `compareLedgerTransactions` order. Every transaction
 * passed in counts, including any dated after today.
 *
 * Deposits repay any negative cash, then fill the cash portion up to the cash
 * cap; any amount above the cap overflows into the investment portion.
 * Expenses deduct from cash first, then from investment; whatever is left
 * makes the cash balance negative. The investment balance never goes below
 * zero. Nothing is clamped, so the total always equals deposits minus
 * expenses.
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
  return sortLedgerTransactions(transactions).reduce<LedgerBalanceResult>(
    (balance, tx) => applyLedgerTransaction(balance, tx, cashCap),
    {
      cashBalance: startingCashBalance,
      investmentBalance: startingInvestmentBalance,
    },
  );
}
