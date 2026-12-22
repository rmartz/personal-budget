import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { isGoalOpen } from "@/lib/firebase/schema/savings-goals";
import { computeMonthlyDepositRate } from "@/lib/goal-funding";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

type DrawingBudget = Pick<
  FundedBudget,
  "closedAt" | "monthlyAmount" | "owedAmount" | "targetAmount"
>;

/**
 * What the budgets will take each month of the deposits the goals would
 * otherwise share (#759). An open budget takes its monthly amount: even a
 * full one collects it again once it is spent, and an ETA spans months, and
 * its carryover cap never limits it (#1156). A
 * closed budget still owed keeps collecting until it is repaid, so it takes
 * its monthly amount, at most what it owes. A budget with no monthly amount
 * takes its whole target, or all it owes: only one saved before allowances
 * has none, and it always has a cap.
 */
export function budgetsMonthlyDraw(budgets: readonly DrawingBudget[]): number {
  const cents = budgets.reduce((sum, budget) => {
    // An open budget with a monthly amount collects all of it, whatever its
    // carryover cap (#1156); one with neither has its whole cap.
    const open = isGoalOpen(budget);
    const limit =
      open && budget.monthlyAmount !== undefined
        ? undefined
        : open
          ? budget.targetAmount
          : budget.owedAmount;
    const limitCents =
      limit === undefined ? Infinity : dollarsToWholeCents(limit);
    const monthlyCents =
      budget.monthlyAmount === undefined
        ? limitCents
        : dollarsToWholeCents(budget.monthlyAmount);
    return sum + Math.min(monthlyCents, limitCents);
  }, 0);
  return cents / 100;
}

/**
 * The monthly amount goal ETAs count on: the ledger's deposit rate to its
 * goals (`computeMonthlyDepositRate` over `inflows`), lowered when the
 * budgets will take more ahead than they took in the past. The rate of what
 * the deposits offered goals and budgets together (`inflows` with
 * `budgetInflows`, deleted budgets' collections included), less what the
 * budgets will take each month (`budgetsMonthlyDraw`), counts when it is the
 * lower: estimates stay conservative, as the owner chose, without counting a
 * budget twice.
 */
export function goalDepositRate(
  inflows: readonly GoalInflow[],
  budgetInflows: readonly GoalInflow[],
  budgets: readonly DrawingBudget[],
  referenceDate: Date,
): number {
  const pastRate = computeMonthlyDepositRate([...inflows], referenceDate);
  const grossRate = computeMonthlyDepositRate(
    [...inflows, ...budgetInflows].sort((a, b) => a.date.localeCompare(b.date)),
    referenceDate,
  );
  const aheadRate = grossRate - budgetsMonthlyDraw(budgets);
  return Math.max(0, Math.min(pastRate, aheadRate));
}
