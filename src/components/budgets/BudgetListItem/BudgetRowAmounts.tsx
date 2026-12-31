"use client";

import { BUDGET_LIST_ITEM_COPY as COPY } from "@/components/budgets/BudgetListItem/BudgetListItem.copy";
import { GoalCashCapWarning } from "@/components/goals/GoalCashCapWarning";
import { InfoTooltip } from "@/components/info-tooltip";
import {
  budgetRepeatOf,
  steadyMonthlyAmount,
} from "@/lib/budgets/budget-repeat";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { formatCurrency, formatWholeCurrency } from "@/lib/formatters";
import { isTargetAboveCashCap } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

const NOTE = "text-xs text-muted-foreground";

export interface BudgetRowAmountsProps {
  budget: FundedBudget;
  /** Its ledger's cash cap: a carryover cap above it shows the warning. */
  cashCap?: number | undefined;
  /** Under the name in a narrow card, aligned to the start, not the end. */
  narrow?: boolean;
}

/** What a budget that repeats faster than monthly may spend (#1307). */
function perPeriodOf({ cadence, periodAmount }: FundedBudget) {
  const repeat = budgetRepeatOf(cadence);
  return repeat === undefined ||
    repeat === "month" ||
    periodAmount === undefined
    ? undefined
    : {
        amount: periodAmount,
        monthly: steadyMonthlyAmount(repeat, periodAmount),
        repeat,
      };
}

/** A budget row's amount, how often it repeats, and its carryover cap. */
export function BudgetRowAmounts({
  budget,
  cashCap,
  narrow = false,
}: BudgetRowAmountsProps) {
  const perPeriod = perPeriodOf(budget);
  const cap =
    budget.targetAmount === undefined
      ? undefined
      : formatCurrency(budget.targetAmount);
  return (
    <div
      className={cn(
        "flex flex-col gap-1",
        narrow ? "items-start text-xs" : "items-end",
      )}
    >
      {budget.monthlyAmount !== undefined && (
        <span>{COPY.monthlyLabel(formatCurrency(budget.monthlyAmount))}</span>
      )}
      {perPeriod !== undefined && (
        <>
          <span>
            {COPY.periodLabels[perPeriod.repeat]({
              amount: formatCurrency(perPeriod.amount),
            })}
          </span>
          {perPeriod.repeat === "twiceMonthly" ? (
            <span className={NOTE}>
              {COPY.monthlyLabel(formatCurrency(perPeriod.monthly))}
            </span>
          ) : (
            // A trigger is a button, which centres its text when it wraps.
            <InfoTooltip
              label={COPY.steadyHints[perPeriod.repeat]}
              className={cn(NOTE, narrow ? "text-left" : "text-right")}
            >
              <span>
                {COPY.steadyLabel({
                  amount: formatWholeCurrency(perPeriod.monthly, "cost"),
                })}
              </span>
            </InfoTooltip>
          )}
        </>
      )}
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        {budget.targetAmount !== undefined &&
          isTargetAboveCashCap(budget.targetAmount, cashCap) && (
            <GoalCashCapWarning cashCap={cashCap} />
          )}
        {cap === undefined ? COPY.uncappedLabel : COPY.capLabel(cap)}
      </span>
    </div>
  );
}
