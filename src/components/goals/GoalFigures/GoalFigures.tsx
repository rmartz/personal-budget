"use client";

import { GOAL_FIGURES_COPY as COPY } from "@/components/goals/copy";
import { GoalProgressBar } from "@/components/goals/GoalProgressBar";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import { computeGoalProgress } from "@/lib/goal-progress";

export interface GoalFiguresProps {
  goal: FundedGoal;
  /** The goal's ledger's cash cap, if it has one. */
  ledgerCashCap?: number;
}

/**
 * A goal's funded and remaining figures: its progress bar while it is open,
 * what it spent once it is closed. The Goals list and the goal's own page
 * both show these, so their figures always agree (#1214).
 */
export function GoalFigures({ goal, ledgerCashCap }: GoalFiguresProps) {
  const progress = computeGoalProgress(goal);

  return isGoalOpen(goal) ? (
    <GoalProgressBar
      cashCap={ledgerCashCap}
      progress={progress}
      targetAmount={goal.targetAmount}
    />
  ) : (
    <p className="text-sm text-muted-foreground">
      {progress.owedAmount > 0
        ? COPY.closedSpentAhead({
            ahead: currencyFormatter.format(progress.owedAmount),
            spent: currencyFormatter.format(progress.spentAmount),
            target: currencyFormatter.format(goal.targetAmount),
          })
        : COPY.closedSpent({
            spent: currencyFormatter.format(progress.spentAmount),
            target: currencyFormatter.format(goal.targetAmount),
          })}
    </p>
  );
}
