"use client";

import { GOAL_CARD_COPY } from "@/components/goals/copy";
import { GoalCashCapWarning } from "@/components/goals/GoalCashCapWarning";
import { Bar } from "@/components/ui/bar";
import { currencyFormatter } from "@/lib/formatters";
import { type GoalProgress, isTargetAboveCashCap } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

export interface GoalProgressBarProps {
  /** The ledger's cash cap: a target above it shows a warning. */
  cashCap?: number;
  /** The goal's figures, from `computeGoalProgress`. */
  progress: GoalProgress;
  targetAmount: number;
}

const WARNING_TEXT = "font-medium text-amber-700 dark:text-amber-400";

export function GoalProgressBar({
  cashCap,
  progress,
  targetAmount,
}: GoalProgressBarProps) {
  const {
    coveredAmount,
    fundedAvailable,
    fundedPercent,
    leftToFund,
    overTargetAmount,
    spentAmount,
    standing,
  } = progress;
  const isOverspent = standing === "overspent";
  const isFullySpent = targetAmount > 0 && spentAmount >= targetAmount;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline gap-1.5">
        <span className="text-2xl font-bold tabular-nums">
          {currencyFormatter.format(coveredAmount)}
        </span>
        <span className="text-sm text-muted-foreground">
          {GOAL_CARD_COPY.ofTarget(currencyFormatter.format(targetAmount))}
        </span>
        {isTargetAboveCashCap(targetAmount, cashCap) && (
          <GoalCashCapWarning cashCap={cashCap} />
        )}
      </div>

      <Bar
        value={fundedPercent}
        tone={isOverspent ? "warning" : undefined}
        className="w-full"
      />

      <div className="flex items-center justify-between gap-2 text-sm">
        <span className={isOverspent ? WARNING_TEXT : "text-muted-foreground"}>
          {isOverspent
            ? GOAL_CARD_COPY.overTargetLabel(
                currencyFormatter.format(overTargetAmount),
              )
            : GOAL_CARD_COPY.fundedLabel(fundedPercent)}
        </span>
        <span
          className={cn(
            "text-right",
            standing === "funded"
              ? "font-medium text-green-600 dark:text-green-400"
              : "text-muted-foreground",
          )}
        >
          {isFullySpent
            ? GOAL_CARD_COPY.fullySpent
            : standing === "funded"
              ? GOAL_CARD_COPY.fullyFunded
              : GOAL_CARD_COPY.toGoLabel(currencyFormatter.format(leftToFund))}
        </span>
      </div>

      {spentAmount > 0 && (
        <p className="text-xs text-muted-foreground">
          {GOAL_CARD_COPY.spentLabel(
            currencyFormatter.format(spentAmount),
            currencyFormatter.format(fundedAvailable),
          )}
        </p>
      )}
    </div>
  );
}
