"use client";

import { EDIT_SAVINGS_GOAL_DIALOG_COPY } from "@/components/savings-goals/copy";
import { GoalFieldWarning } from "@/components/savings-goals/GoalFieldWarning";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import { computeGoalProgress, targetChangeOutcome } from "@/lib/goal-progress";

export interface TargetOutcomeNoteProps {
  goal: FundedSavingsGoal;
  /** The target as typed. */
  targetAmountRaw: string;
}

/** Says what a changed target would make of the goal before it is saved. */
export function TargetOutcomeNote({
  goal,
  targetAmountRaw,
}: TargetOutcomeNoteProps) {
  const typedTarget = Number(targetAmountRaw);
  const outcome =
    targetAmountRaw.trim() !== "" &&
    typedTarget > 0 &&
    typedTarget !== goal.targetAmount
      ? targetChangeOutcome(goal, typedTarget)
      : undefined;
  const { spentAmount } = computeGoalProgress(goal);
  const spent = currencyFormatter.format(spentAmount);
  return (
    <>
      {outcome === "excess-funding" && (
        <GoalFieldWarning className="-mt-2">
          {EDIT_SAVINGS_GOAL_DIALOG_COPY.targetOutcome[outcome]}
        </GoalFieldWarning>
      )}
      {outcome === "fully-spent" && (
        <p className="-mt-2 text-xs text-muted-foreground">
          {typedTarget === spentAmount
            ? EDIT_SAVINGS_GOAL_DIALOG_COPY.targetOutcome["spent-meets-target"](
                spent,
              )
            : EDIT_SAVINGS_GOAL_DIALOG_COPY.targetOutcome["spent-past-target"](
                spent,
              )}
        </p>
      )}
    </>
  );
}
