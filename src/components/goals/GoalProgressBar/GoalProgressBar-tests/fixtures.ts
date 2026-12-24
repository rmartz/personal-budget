import type { GoalProgressBarProps } from "@/components/goals/GoalProgressBar";
import { computeGoalProgress } from "@/lib/goal-progress";

export interface BarFigures {
  cashCap?: number;
  fundedAmount: number;
  spentAmount: number;
  targetAmount: number;
}

/** A goal's bar props from its figures, with any spending as one purchase. */
export function makeBarProps({
  cashCap,
  fundedAmount,
  spentAmount,
  targetAmount,
}: BarFigures): GoalProgressBarProps {
  const purchases =
    spentAmount > 0
      ? [{ amount: spentAmount, date: "2026-03-09", id: "p1" }]
      : [];
  return {
    cashCap,
    progress: computeGoalProgress({
      fundedAmount,
      owedAmount: 0,
      purchases,
      targetAmount,
    }),
    targetAmount,
  };
}
