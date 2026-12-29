"use client";

import Link from "next/link";

import { GOAL_CARD_COPY, GOALS_LIST_COPY } from "@/components/goals/copy";
import { GoalEta } from "@/components/goals/GoalEta";
import { GoalFigures } from "@/components/goals/GoalFigures";
import { Card } from "@/components/ui/card";
import { formatCalendarDay } from "@/lib/calendar-day";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import type { GoalOwnEta } from "@/lib/goal-own-eta";
import { computeGoalProgress, type GoalStanding } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";

const WARNING_TEXT = "font-medium text-amber-700 dark:text-amber-400";

const GOAL_CARD_STATUS: Record<GoalStanding, string> = {
  funded: GOALS_LIST_COPY.etaFunded,
  funding: GOALS_LIST_COPY.etaPlaceholder,
  overspent: GOALS_LIST_COPY.etaOverspent,
  owed: GOALS_LIST_COPY.etaOwed,
};

const STATUS_TEXT = "shrink-0 text-xs";

/**
 * Inside the card only its link and its tooltips take the pointer: anything
 * else drawn over the stretched link (a `Bar` is positioned) lets a click
 * through to it, and the tooltips are lifted above it, to hover or tap.
 */
const ONLY_LINK_AND_TOOLTIPS_TAKE_POINTER =
  "[&_*]:pointer-events-none [&_a]:pointer-events-auto [&_[data-slot=tooltip-trigger]]:pointer-events-auto [&_[data-slot=tooltip-trigger]]:relative [&_[data-slot=tooltip-trigger]]:z-10";

export interface GoalCardProps {
  /**
   * When the open goal is expected to be funded (`ledgerGoalEtas`, #1067):
   * shown in place of its status while it still needs funding.
   */
  eta?: GoalOwnEta;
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
  eta,
  goal,
  ledgerCashCap,
  ledgerName,
  rank,
}: GoalCardProps) {
  const progress = computeGoalProgress(goal);
  const isOpen = isGoalOpen(goal);
  const isOverspent = progress.standing === "overspent";
  // The ETA takes the status's place: a goal spent ahead says so in its
  // figures. Only an overspent goal, a warning, keeps its status too. With
  // no ETA given (a story) the status shows as before.
  const shownEta = eta === undefined || eta.kind === "funded" ? undefined : eta;

  return (
    // The name's link stretches over the whole card (its ::after fills it),
    // so the card's tooltips sit beside the link, not in it, lifted above it.
    <Card
      className={cn(
        "relative flex h-full flex-col gap-3 p-4 transition-colors hover:bg-muted/50",
        ONLY_LINK_AND_TOOLTIPS_TAKE_POINTER,
      )}
      data-goal-card
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold tracking-widest text-muted-foreground">
          {ledgerName.toUpperCase()}{" "}
          <span className="whitespace-nowrap">
            {GOAL_CARD_COPY.eyebrowSeparator}{" "}
            {goal.closedAt === undefined
              ? GOAL_CARD_COPY.priorityLabel(rank).toUpperCase()
              : GOAL_CARD_COPY.closedLabel(
                  formatCalendarDay(goal.closedAt),
                ).toUpperCase()}
          </span>
        </span>
        {isOpen && (
          <span className="flex shrink-0 flex-col items-end gap-1">
            {(shownEta === undefined || isOverspent) && (
              <span
                className={cn(
                  STATUS_TEXT,
                  isOverspent ? WARNING_TEXT : "text-muted-foreground",
                )}
              >
                {GOAL_CARD_STATUS[progress.standing]}
              </span>
            )}
            {shownEta !== undefined && (
              <GoalEta
                eta={shownEta}
                className={cn(STATUS_TEXT, "text-muted-foreground")}
              />
            )}
          </span>
        )}
      </div>

      <p className="text-base font-semibold leading-snug">
        <Link
          href={`/goals/${goal.id}/purchase`}
          className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {goal.name}
        </Link>
      </p>

      <GoalFigures goal={goal} ledgerCashCap={ledgerCashCap} />
    </Card>
  );
}
