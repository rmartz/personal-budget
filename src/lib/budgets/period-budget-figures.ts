import {
  type BudgetFigures,
  carriedOverLeftCents,
  collectingCentsFor,
  wholePercent,
} from "@/lib/budgets/budget-figure-parts";
import { shiftIsoMonth } from "@/lib/dates";
import type {
  BudgetPeriodFigures,
  FundedBudget,
} from "@/lib/firebase/schema/savings-goals";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * The figures of a budget with a cadence (#1307): what its current period
 * has left (`periodFigures`). Spending ahead comes off its next period, so
 * next month still starts with all it collects.
 */
export function periodBudgetFigures(
  budget: Pick<FundedBudget, "collected" | "fundedAmount">,
  period: BudgetPeriodFigures,
  spentAmount: number,
  month: string,
): BudgetFigures {
  const collectingCents = collectingCentsFor(budget, shiftIsoMonth(month, 1));
  const targetCents = dollarsToWholeCents(period.nextMonthTarget);
  const heldCents =
    dollarsToWholeCents(budget.fundedAmount) - dollarsToWholeCents(spentAmount);
  const leftCents = Math.max(0, dollarsToWholeCents(period.availableAmount));
  return {
    availableAmount: period.availableAmount,
    carriedInAmount: period.carriedInAmount,
    carriedOverLeftAmount:
      carriedOverLeftCents(
        dollarsToWholeCents(period.availableAmount),
        dollarsToWholeCents(period.carriedInAmount),
      ) / 100,
    collectingAmount: collectingCents / 100,
    // Next month may need nothing more, once moving its days freed enough.
    fundedPercent:
      targetCents > 0 ? wholePercent(collectingCents, targetCents) : 100,
    keptAmount: Math.max(0, heldCents - collectingCents - leftCents) / 100,
    nextMonthAmount: collectingCents / 100,
    spentAheadAmount: Math.max(0, -period.availableAmount),
    spentAheadPercent: 0,
    spentAmount,
  };
}
