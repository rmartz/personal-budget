import { monthFirstDay } from "@/lib/calendar-day";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { isGoalOpen } from "@/lib/firebase/schema/savings-goals";
import { computeMonthlyDepositRate } from "@/lib/goal-funding";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

type DrawingBudget = Pick<
  FundedBudget,
  | "closedAt"
  | "collected"
  | "fundedAmount"
  | "id"
  | "monthlyAmount"
  | "owedAmount"
  | "targetAmount"
>;

/**
 * What the budgets will take each month of the deposits the goals would
 * otherwise share (#759): an open budget its monthly amount, at most its
 * room below its target, and one with no monthly amount all its room. A
 * closed budget still owed keeps collecting until it is repaid, so it takes
 * its monthly amount, at most what it owes.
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
 * goals (`computeMonthlyDepositRate`), lowered when the budgets will take
 * more ahead than they took in the past. The deposits' rate with the
 * budgets' past collections added back, less what they will take each month
 * (`budgetsMonthlyDraw`), counts when it is the lower: estimates stay
 * conservative, as the owner chose, without counting a budget twice.
 */
export function goalDepositRate(
  inflows: readonly GoalInflow[],
  budgets: readonly DrawingBudget[],
  spentAmounts: Record<string, number>,
  referenceDate: Date,
): number {
  const pastRate = computeMonthlyDepositRate([...inflows], referenceDate);
  // A month's collection counts from that month's first day, like a deposit.
  const collections = budgets.flatMap((budget) =>
    (budget.collected ?? []).map(({ amount, month }) => ({
      amount,
      date: monthFirstDay(month),
    })),
  );
  const grossRate = computeMonthlyDepositRate(
    [...inflows, ...collections].sort((a, b) => a.date.localeCompare(b.date)),
    referenceDate,
  );
  const aheadRate = grossRate - budgetsMonthlyDraw(budgets, spentAmounts);
  return Math.max(0, Math.min(pastRate, aheadRate));
}
