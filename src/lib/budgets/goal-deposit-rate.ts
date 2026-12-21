import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { isGoalOpen } from "@/lib/firebase/schema/savings-goals";
import { computeMonthlyDepositRate } from "@/lib/goal-funding";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

type DrawingBudget = Pick<
  FundedBudget,
  | "closedAt"
  | "fundedAmount"
  | "id"
  | "monthlyAmount"
  | "owedAmount"
  | "targetAmount"
>;

/**
 * What the budgets will take each month of the deposits the goals would
 * otherwise share (#759): an open budget its monthly amount, at most its
 * room below its target. A closed budget still owed keeps collecting until
 * it is repaid, so it takes its monthly amount, at most what it owes. A
 * budget with no monthly amount takes all its room, or all it owes, every
 * month: only one saved before allowances has none.
 */
export function budgetsMonthlyDraw(
  budgets: readonly DrawingBudget[],
  spentAmounts: Record<string, number>,
): number {
  const cents = budgets.reduce((sum, budget) => {
    const heldCents =
      dollarsToWholeCents(budget.fundedAmount) -
      dollarsToWholeCents(spentAmounts[budget.id] ?? 0);
    const roomCents = isGoalOpen(budget)
      ? Math.max(0, dollarsToWholeCents(budget.targetAmount) - heldCents)
      : dollarsToWholeCents(budget.owedAmount);
    const monthlyCents =
      budget.monthlyAmount === undefined
        ? roomCents
        : dollarsToWholeCents(budget.monthlyAmount);
    return sum + Math.min(monthlyCents, roomCents);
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
  spentAmounts: Record<string, number>,
  referenceDate: Date,
): number {
  const pastRate = computeMonthlyDepositRate([...inflows], referenceDate);
  const grossRate = computeMonthlyDepositRate(
    [...inflows, ...budgetInflows].sort((a, b) => a.date.localeCompare(b.date)),
    referenceDate,
  );
  const aheadRate = grossRate - budgetsMonthlyDraw(budgets, spentAmounts);
  return Math.max(0, Math.min(pastRate, aheadRate));
}
