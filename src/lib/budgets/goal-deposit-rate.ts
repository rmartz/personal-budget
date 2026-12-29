import { formatLocalIsoMonth } from "@/lib/dates";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { isGoalOpen } from "@/lib/firebase/schema/savings-goals";
import { computeMonthlyDepositRate } from "@/lib/goal-funding";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import {
  type Cadence,
  projectFunding,
  proratedSetAsideCents,
} from "@/lib/schedule";

type DrawingBudget = Pick<
  FundedBudget,
  | "cadence"
  | "closedAt"
  | "monthlyAmount"
  | "owedAmount"
  | "periodAmount"
  | "targetAmount"
>;

// How far ahead a cadence's draw looks: a year covers every month cadence
// the MVP offers and the 5-week months of a week cadence.
const DRAW_MONTHS = 12;

/**
 * What a record with a cadence (#1291) takes in its fullest month over the
 * coming year, in cents, projected from the start of `month` holding what it
 * would on its steady schedule (`projectFunding`), not assumed to be S.
 */
function cadenceDrawCents(
  cadence: Cadence,
  periodAmount: number,
  month: string,
): number {
  const periodCents = dollarsToWholeCents(periodAmount);
  return Math.max(
    0,
    ...projectFunding(
      cadence,
      periodCents,
      proratedSetAsideCents(cadence, periodCents, month),
      month,
      DRAW_MONTHS,
    ).map((row) => row.allowanceCents),
  );
}

/**
 * What the budgets will take each month of the deposits the goals would
 * otherwise share (#759). An open budget takes its monthly amount: even a
 * full one collects it again once it is spent, and an ETA spans months, and
 * its carryover cap never limits it (#1156). A
 * closed budget still owed keeps collecting until it is repaid, so it takes
 * its monthly amount, at most what it owes. A budget with no monthly amount
 * takes its whole target, or all it owes: only one saved before allowances
 * has none, and it always has a cap. A budget or Bill with a cadence (#1291)
 * takes its fullest projected allowance over the coming year from `month`
 * (`YYYY-MM`), which is conservative for the goals.
 */
export function budgetsMonthlyDraw(
  budgets: readonly DrawingBudget[],
  month: string,
): number {
  const cents = budgets.reduce((sum, budget) => {
    // An open budget with a monthly amount or a cadence collects all of it,
    // whatever its carryover cap (#1156); one with neither has its whole cap.
    const open = isGoalOpen(budget);
    const allowanceCents =
      budget.cadence !== undefined && budget.periodAmount !== undefined
        ? cadenceDrawCents(budget.cadence, budget.periodAmount, month)
        : budget.monthlyAmount === undefined
          ? undefined
          : dollarsToWholeCents(budget.monthlyAmount);
    const limit =
      open && allowanceCents !== undefined
        ? undefined
        : open
          ? budget.targetAmount
          : budget.owedAmount;
    const limitCents =
      limit === undefined ? Infinity : dollarsToWholeCents(limit);
    const monthlyCents = allowanceCents ?? limitCents;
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
  const aheadRate =
    grossRate - budgetsMonthlyDraw(budgets, formatLocalIsoMonth(referenceDate));
  return Math.max(0, Math.min(pastRate, aheadRate));
}
