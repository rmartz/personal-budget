"use client";

import {
  GOAL_OVERSPENT_BAR_COPY,
  GOAL_OWED_COPY,
} from "@/components/goals/copy";
import { goalBarParts, goalBarSegments } from "@/components/goals/goal-bar";
import { goalBarValueText } from "@/components/goals/goal-bar-value-text";
import { InfoTooltip } from "@/components/info-tooltip";
import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { Bar } from "@/components/ui/bar";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import { computeGoalProgress } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

const PROGRESS_LABEL = "whitespace-nowrap tabular-nums text-xs";
const WARNING_TEXT = "font-medium text-amber-700 dark:text-amber-400";

export interface GoalRowProgressProps {
  goal: FundedGoal;
  /**
   * The copy shown under the name in a narrow card, rather than in its own
   * cell: it is marked `data-goal-progress-narrow`, not `data-goal-progress`.
   */
  narrow?: boolean;
}

/**
 * A goal row's progress bar and how far along it is: "Funded", a
 * percentage, or a warning. "Spent ahead" sits under the bar, not beside
 * it, so it adds no width to the column over a percentage.
 */
export function GoalRowProgress({
  goal,
  narrow = false,
}: GoalRowProgressProps) {
  const progress = computeGoalProgress(goal);
  const { fundedPercent, standing } = progress;
  const isOverspent = standing === "overspent";
  const isOwed = progress.owedAmount > 0;
  const segments = goalBarSegments(progress, goal.targetAmount);
  const valueText = goalBarValueText(
    goalBarParts(progress, goal.targetAmount),
    progress.overTargetAmount,
  );
  const progressLabel =
    standing === "funded"
      ? SAVINGS_GOAL_LIST_ITEM_COPY.fundedLabel
      : `${fundedPercent.toString()}%`;

  return (
    <div
      className={cn(
        "flex",
        isOwed && !isOverspent
          ? "flex-col items-start gap-1"
          : "items-center gap-2",
      )}
      data-goal-progress={narrow ? undefined : ""}
      data-goal-progress-narrow={narrow ? "" : undefined}
    >
      <Bar
        value={segments.funded}
        spent={segments.spent}
        owed={segments.owed}
        overspent={segments.owedPastTarget}
        aria-valuetext={valueText}
        className="min-w-12 max-w-24"
      />
      {isOverspent ? (
        // Past its target, that is the warning, whatever is still ahead.
        <InfoTooltip
          label={isOwed ? GOAL_OWED_COPY.hint : GOAL_OVERSPENT_BAR_COPY.hint}
          variant="warning"
          className={cn(PROGRESS_LABEL, WARNING_TEXT)}
        >
          <span>{SAVINGS_GOAL_LIST_ITEM_COPY.overspentLabel}</span>
        </InfoTooltip>
      ) : isOwed ? (
        <InfoTooltip
          label={GOAL_OWED_COPY.hint}
          // Wraps onto two lines, so it is never wider than a bar and a
          // percentage side by side.
          className="tabular-nums text-xs text-muted-foreground"
        >
          <span>{SAVINGS_GOAL_LIST_ITEM_COPY.owedLabel}</span>
        </InfoTooltip>
      ) : (
        <span className={cn(PROGRESS_LABEL, "text-muted-foreground")}>
          {progressLabel}
        </span>
      )}
    </div>
  );
}
