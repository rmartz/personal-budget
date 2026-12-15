import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";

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
 * Orders a ledger's transactions for replay: by calendar day, deposits before
 * expenses on the same day (so a same-day deposit funds a same-day expense),
 * then by id for a stable order.
 */
export function sortLedgerTransactions(
  transactions: BudgetLedgerTransaction[],
): BudgetLedgerTransaction[] {
  const dayOf = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const typeRank = (tx: BudgetLedgerTransaction) =>
    tx.type === BudgetLedgerTransactionType.Deposit ? 0 : 1;
  return [...transactions].sort((a, b) => {
    const dateDiff = dayOf(a.date) - dayOf(b.date);
    if (dateDiff !== 0) return dateDiff;
    const typeDiff = typeRank(a) - typeRank(b);
    if (typeDiff !== 0) return typeDiff;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Applies one transaction to a ledger's cash and investment balances. */
export function applyLedgerTransaction(
  balance: LedgerBalanceResult,
  tx: BudgetLedgerTransaction,
  cashCap: number | undefined,
): LedgerBalanceResult {
  return tx.type === BudgetLedgerTransactionType.Deposit
    ? applyDepositSplit({ ...balance, cashCap, depositAmount: tx.amount })
    : applyExpenseDeduction({ ...balance, expenseAmount: tx.amount });
}

/**
 * How far a ledger is overspent: the amount its cash is below zero, or 0 when
 * it is not overspent.
 */
export function overspentAmount(cashBalance: number): number {
  return Math.max(0, -cashBalance);
}

/**
 * Computes the cash and investment balance of a ledger by replaying its
 * transactions in chronological order.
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
