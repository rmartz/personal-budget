"use client";

import type { ReactNode } from "react";

import { SAVINGS_GOAL_LIST_ITEM_COPY } from "@/components/savings-goals/copy";
import { GOALS_NARROW_ONLY } from "@/components/savings-goals/goals-table";
import { GoalRowProgress } from "@/components/savings-goals/SavingsGoalListItem/GoalRowProgress";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import { cn } from "@/lib/utils";

export interface GoalRowNarrowDetailsProps {
  /** Its ETA, when it still needs funding (#1067). */
  eta: ReactNode;
  goal: FundedGoal;
  /** The formatted target. */
  target: string;
  /** The cash cap warning, when the target is above the ledger's cap. */
  warning: ReactNode;
}

/**
 * What a goal row shows under its name in a narrow card, in place of its
 * hidden columns (#1262): its progress, its target and its ETA.
 */
export function GoalRowNarrowDetails({
  eta,
  goal,
  target,
  warning,
}: GoalRowNarrowDetailsProps) {
  return (
    <div
      className={cn(GOALS_NARROW_ONLY, "flex-col items-start gap-1")}
      data-goal-narrow-details
    >
      <GoalRowProgress goal={goal} narrow />
      <span className="inline-flex items-center gap-1 font-mono text-xs font-normal text-muted-foreground">
        {warning}
        {SAVINGS_GOAL_LIST_ITEM_COPY.narrowTargetLabel({ amount: target })}
      </span>
      {eta}
    </div>
  );
}
