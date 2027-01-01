"use client";

import { BUDGET_LIST_ITEM_COPY as COPY } from "@/components/budgets/BudgetListItem/BudgetListItem.copy";
import type { BudgetFigures } from "@/lib/budgets/budget-figures";
import { budgetRepeatOf } from "@/lib/budgets/budget-repeat";
import {
  dayAfter,
  firstCalendarDayOfMonth,
  formatCalendarDayNoYear,
  shiftIsoMonth,
} from "@/lib/dates";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { formatCurrency } from "@/lib/formatters";

const WRAPPING_NOTE = "text-right text-xs text-muted-foreground";
const NOTE = `${WRAPPING_NOTE} @3xl:whitespace-nowrap`;

export interface BudgetRowAvailableProps {
  budget: Pick<
    FundedBudget,
    "cadence" | "period" | "periodAmount" | "targetAmount"
  >;
  figures: BudgetFigures;
  month: string;
}

/**
 * What a budget can spend now: this month, or in its current period when it
 * repeats faster (#1307). Spending past that is told neutrally, with where
 * it comes off, never as a warning.
 */
export function BudgetRowAvailable({
  budget: { cadence, period, periodAmount = 0, targetAmount = Infinity },
  figures,
  month,
}: BudgetRowAvailableProps) {
  const isWeekly = budgetRepeatOf(cadence) === "week";
  const isAhead = period !== undefined && figures.spentAheadAmount > 0;
  const amount = formatCurrency(
    isAhead ? figures.spentAheadAmount : figures.availableAmount,
  );
  const nextOn = formatCalendarDayNoYear(
    period === undefined
      ? firstCalendarDayOfMonth(shiftIsoMonth(month, 1))
      : dayAfter(period.end),
  );
  return (
    <div className="flex flex-col items-end gap-1">
      <span className="@3xl:whitespace-nowrap">
        {period === undefined
          ? amount
          : isAhead
            ? COPY.periodSpentAhead({ amount })
            : isWeekly
              ? COPY.leftThisWeek({ amount })
              : COPY.leftThrough({
                  amount,
                  day: formatCalendarDayNoYear(period.end),
                })}
      </span>
      {isAhead && (
        <span className={NOTE}>
          {figures.spentAheadAmount > periodAmount
            ? COPY.comesOffNextPeriods({ day: nextOn })
            : isWeekly
              ? COPY.comesOffNextWeek
              : COPY.comesOffNextPeriod({ day: nextOn })}
        </span>
      )}
      {/* The part it carried over, which its carryover cap limits
          (#1156). */}
      {figures.carriedOverAmount > 0 && (
        <span className={NOTE}>
          {COPY.carriedOverLabel({
            amount: formatCurrency(figures.carriedOverAmount),
          })}
        </span>
      )}
      {/* A cap that was lowered waits for the next period (#1398). It wraps,
          so the table still fits a tablet. */}
      {figures.carriedOverAmount > targetAmount && (
        <span className={WRAPPING_NOTE}>
          {COPY.capAppliesOn({ day: nextOn })}
        </span>
      )}
    </div>
  );
}
