"use client";

import { BUDGET_LIST_ITEM_COPY as COPY } from "@/components/budgets/BudgetListItem/BudgetListItem.copy";
import { GoalCashCapWarning } from "@/components/goals/GoalCashCapWarning";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import { isTargetAboveCashCap } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

export interface BudgetRowAmountsProps {
  budget: FundedBudget;
  /** Its ledger's cash cap: a carryover cap above it shows the warning. */
  cashCap?: number | undefined;
  /** Under the name in a narrow card, aligned to the start, not the end. */
  narrow?: boolean;
}

/** A budget row's monthly amount and carryover cap. */
export function BudgetRowAmounts({
  budget,
  cashCap,
  narrow = false,
}: BudgetRowAmountsProps) {
  const cap =
    budget.targetAmount === undefined
      ? undefined
      : currencyFormatter.format(budget.targetAmount);
  return (
    <div
      className={cn(
        "flex flex-col gap-1 font-mono",
        narrow ? "items-start text-xs" : "items-end",
      )}
    >
      {budget.monthlyAmount !== undefined && (
        <span>
          {COPY.monthlyLabel(currencyFormatter.format(budget.monthlyAmount))}
        </span>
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
