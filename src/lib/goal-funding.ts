import { calendarDayOf, calendarDayToLocalDate } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { compareLedgerTransactions } from "@/lib/ledgers/transaction-order";

import { applyDepositSplit } from "./reconciliation/deposit-split";
import { applyExpenseDeduction } from "./reconciliation/expense-deduction";

/**
 * Sums the exact cash-allocated portion of each in-window deposit by replaying
 * the transactions chronologically through the same cash/investment split logic
 * the ledger uses (`applyDepositSplit` / `applyExpenseDeduction`), tracking a
 * running cash balance throughout.
 *
 * When `cashCap` is undefined, every deposit flows entirely into cash, so the
 * sum equals the raw in-window deposit total. When a cap is set, each deposit's
 * cash portion is `Math.min(amount, cashCap - cashBalance)` — the true split,
 * not the `Math.min(amount, cashCap)` upper bound. Expenses draw cash down
 * first, freeing cap space for subsequent deposits, so the running balance
 * faithfully mirrors the ledger's reconciled state.
 *
 * `inWindowIds` restricts the cash-portion accumulation to deposits within the
 * projection window, while the replay itself processes every transaction passed
 * in so the running balance reflects all activity preceding each in-window
 * deposit.
 */
function sumWindowedCashDeposits(
  transactions: BudgetLedgerTransaction[],
  inWindowIds: Set<string>,
  cashCap: number | undefined,
): number {
  const sorted = [...transactions].sort(compareLedgerTransactions);

  let cashBalance = 0;
  let investmentBalance = 0;
  let windowedCash = 0;

  for (const tx of sorted) {
    if (tx.type === BudgetLedgerTransactionType.Deposit) {
      const next = applyDepositSplit({
        cashBalance,
        cashCap,
        depositAmount: tx.amount,
        investmentBalance,
      });
      if (inWindowIds.has(tx.id)) {
        windowedCash += next.cashBalance - cashBalance;
      }
      cashBalance = next.cashBalance;
      investmentBalance = next.investmentBalance;
    } else {
      const next = applyExpenseDeduction({
        cashBalance,
        expenseAmount: tx.amount,
        investmentBalance,
      });
      cashBalance = Math.max(0, next.cashBalance);
      investmentBalance = Math.max(0, next.investmentBalance);
    }
  }

  return windowedCash;
}

/**
 * Computes the average monthly deposit amount from a transaction history.
 *
 * The time window runs from the calendar month of the earliest deposit to the
 * calendar month of the reference date (exclusive of the start month — e.g.
 * January to June yields 5 months). The window is clamped to a minimum of 1
 * month so a single-month history still yields a meaningful rate.
 *
 * Only deposits on or before `referenceDate` are included — future-dated
 * entries (possible via the deposit dialog) are excluded from both the sum
 * and the earliest-deposit anchor, so they cannot inflate the projected rate.
 *
 * Transaction dates are calendar days, so they are compared with the local
 * calendar day of `referenceDate`: a deposit dated "today" is always included,
 * whatever the caller's UTC offset.
 *
 * When `cashCap` is provided, the rate reflects only the exact cash-allocated
 * portion of each deposit — derived by replaying the full transaction history
 * through the ledger's cash/investment split (`applyDepositSplit`) and tracking
 * a running cash balance. This is the true split (`Math.min(amount, cashCap -
 * cashBalance)`), not the `Math.min(amount, cashCap)` upper bound, so a
 * persistently-high cash balance no longer overstates the projected rate. Omit
 * `cashCap` (or pass `undefined`) for ledgers with no cash cap, in which case
 * deposits contribute their full amount.
 */
export function computeMonthlyDepositRate(
  transactions: BudgetLedgerTransaction[],
  referenceDate: Date = new Date(),
  cashCap?: number,
): number {
  const referenceDay = calendarDayOf(referenceDate);
  const isInWindow = (tx: BudgetLedgerTransaction): boolean =>
    tx.date <= referenceDay;

  const deposits = transactions.filter(
    (tx) => tx.type === BudgetLedgerTransactionType.Deposit && isInWindow(tx),
  );

  if (deposits.length === 0) return 0;

  const inWindowIds = new Set(deposits.map((tx) => tx.id));
  const totalCashDeposits = sumWindowedCashDeposits(
    transactions.filter(isInWindow),
    inWindowIds,
    cashCap,
  );

  const earliestDeposit = deposits.reduce((earliest, tx) =>
    tx.date < earliest.date ? tx : earliest,
  );

  const refMonths = referenceDate.getFullYear() * 12 + referenceDate.getMonth();
  const start = calendarDayToLocalDate(earliestDeposit.date);
  const startMonths = start.getFullYear() * 12 + start.getMonth();

  const monthsElapsed = Math.max(1, refMonths - startMonths);

  return totalCashDeposits / monthsElapsed;
}

/**
 * Computes the Zipf weight for each goal in the set, normalised so all shares
 * sum to 1. The harmonic sum is computed once for the entire set, making this
 * O(n) regardless of how many per-goal projections are subsequently derived.
 *
 * Returns an empty Map when the harmonic sum is 0, which occurs when `goals`
 * is empty or when all goals have non-finite priorities.
 */
export function computeZipfShares(
  goals: BudgetLedgerSavingsGoal[],
): Map<string, number> {
  const harmonic = goals.reduce((sum, g) => sum + 1 / g.priority, 0);
  if (harmonic === 0) return new Map();
  return new Map(goals.map((g) => [g.id, 1 / g.priority / harmonic]));
}

/**
 * Projects the date by which the given goal will be fully funded, given a
 * precomputed Zipf share for that goal and the ledger's monthly allocation.
 *
 * Returns `undefined` when:
 * - `monthlyAllocation` is 0 or `share` is 0 (cannot project without income)
 * - The goal is already fully funded (`fundedAmount >= targetAmount`)
 *
 * Prefer this function in loops where multiple goals share the same denominator
 * set — precompute shares with `computeZipfShares` and pass each goal's share
 * here to keep the total work O(n) instead of O(n²).
 */
export function computeGoalEtaFromShare(
  goal: BudgetLedgerSavingsGoal,
  share: number,
  monthlyAllocation: number,
  referenceDate: Date = new Date(),
): Date | undefined {
  const remaining = goal.targetAmount - goal.fundedAmount;
  if (remaining <= 0) return undefined;

  const monthlyForGoal = monthlyAllocation * share;
  if (!(monthlyForGoal > 0)) return undefined;

  const monthsNeeded = Math.ceil(remaining / monthlyForGoal);

  return new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + monthsNeeded,
    1,
  );
}

/**
 * Projects the date by which the given goal will be fully funded, based on a
 * Zipf-weighted share of the ledger's monthly deposit allocation.
 *
 * Returns `undefined` when:
 * - `monthlyAllocation` is 0 (cannot project without income data)
 * - The goal is already fully funded (`fundedAmount >= targetAmount`)
 *
 * `allGoals` must include `goal` itself so that the Zipf denominator is
 * computed correctly across all competing goals.
 *
 * When projecting ETAs for multiple goals that share the same denominator set,
 * prefer `computeZipfShares` + `computeGoalEtaFromShare` to avoid recomputing
 * the harmonic sum for each goal.
 */
export function computeGoalEta(
  goal: BudgetLedgerSavingsGoal,
  allGoals: BudgetLedgerSavingsGoal[],
  monthlyAllocation: number,
  referenceDate: Date = new Date(),
): Date | undefined {
  if (monthlyAllocation === 0) return undefined;

  const harmonic = allGoals.reduce((sum, g) => sum + 1 / g.priority, 0);
  const share = harmonic === 0 ? 0 : 1 / goal.priority / harmonic;

  return computeGoalEtaFromShare(goal, share, monthlyAllocation, referenceDate);
}
