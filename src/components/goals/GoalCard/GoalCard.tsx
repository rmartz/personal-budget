"use client";

import Link from "next/link";

import { GOAL_CARD_COPY, GOALS_LIST_COPY } from "@/components/goals/copy";
import { GoalFigures } from "@/components/goals/GoalFigures";
import { Card } from "@/components/ui/card";
import { formatCalendarDay } from "@/lib/calendar-day";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { computeGoalProgress, type GoalStanding } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

const WARNING_TEXT = "font-medium text-amber-700 dark:text-amber-400";

const GOAL_CARD_STATUS: Record<GoalStanding, string> = {
  funded: GOALS_LIST_COPY.etaFunded,
  funding: GOALS_LIST_COPY.etaPlaceholder,
  overspent: GOALS_LIST_COPY.etaOverspent,
  owed: GOALS_LIST_COPY.etaOwed,
};

export interface GoalCardProps {
  goal: FundedGoal;
  /** The goal's ledger's cash cap, if it has one. */
  ledgerCashCap?: number;
  ledgerName: string;
  /**
   * Where the goal ranks among its ledger's open goals, from 1, as the
   * ledger's Budgets & Goals list numbers it (`groupRanks`).
   */
  rank: number;
}

export function GoalCard({
  goal,
  ledgerCashCap,
  ledgerName,
  rank,
}: GoalCardProps) {
  const progress = computeGoalProgress(goal);
  const isOpen = isGoalOpen(goal);

  return (
    <Link href={`/goals/${goal.id}/purchase`} className="block">
      <Card className="flex h-full flex-col gap-3 p-4 transition-colors hover:bg-muted/50">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold tracking-widest text-muted-foreground">
            {ledgerName.toUpperCase()} {GOAL_CARD_COPY.eyebrowSeparator}{" "}
            {goal.closedAt === undefined
              ? GOAL_CARD_COPY.priorityLabel(rank).toUpperCase()
              : GOAL_CARD_COPY.closedLabel(
                  formatCalendarDay(goal.closedAt),
                ).toUpperCase()}
          </span>
          {isOpen && (
            <span
              className={cn(
                "shrink-0 text-xs",
                progress.standing === "overspent"
                  ? WARNING_TEXT
                  : "text-muted-foreground",
              )}
            >
              {GOAL_CARD_STATUS[progress.standing]}
            </span>
          )}
        </div>

        <p className="text-base font-semibold leading-snug">{goal.name}</p>

        <GoalFigures goal={goal} ledgerCashCap={ledgerCashCap} />
      </Card>
    </Link>
  );
}
