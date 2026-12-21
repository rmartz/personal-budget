"use client";

import Link from "next/link";
import { useId } from "react";

import { goalsHref } from "@/components/goals/goals-href";
import { LEDGER_GOALS_SUMMARY_COPY } from "@/components/ledger-detail/copy";
import {
  type SavingsGoalListBudgets,
  SavingsGoalListView,
} from "@/components/savings-goals";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";

/** How many of a ledger's open goals its page shows (#869). */
export const LEDGER_PAGE_GOAL_LIMIT = 3;

export interface LedgerGoalsSummaryProps {
  cashCap?: number;
  /** Show a placeholder while the goals load. */
  isLoading?: boolean;
  /** The ledger's open goals; the top ones by priority are shown. */
  openGoals: FundedGoal[];
  /** The ledger's open budgets, listed among the goals in priority order. */
  budgets?: SavingsGoalListBudgets;
  /** Leave the list out, as after a failed load with nothing to show. */
  hideList?: boolean;
  onAddBudget: () => void;
  onAddGoal: () => void;
  onDeleteGoal: (id: string) => void;
  onEditGoal: (
    id: string,
    data: { name: string; targetAmount: number },
  ) => Promise<void>;
  onReorderGoal: (goalId: string, swapWithId: string) => Promise<void>;
}

/**
 * The ledger page's budgets and goals, in their one priority order (#759):
 * its top open goals, with their row actions, and a link to the rest on the
 * Goals page (#869). A ledger with budgets lists everything: the Goals page
 * doesn't list budgets yet, so a budget past the limit would be out of
 * reach.
 */
export function LedgerGoalsSummary({
  cashCap,
  isLoading = false,
  openGoals,
  budgets,
  hideList = false,
  onAddBudget,
  onAddGoal,
  onDeleteGoal,
  onEditGoal,
  onReorderGoal,
}: LedgerGoalsSummaryProps) {
  const headingId = useId();
  const hasBudgets = (budgets?.items.length ?? 0) > 0;
  // The goals carry their ledger, so the link needs no ledger to have loaded.
  const moreGoalsLedgerId =
    !hasBudgets && openGoals.length > LEDGER_PAGE_GOAL_LIMIT
      ? openGoals[0]?.ledgerId
      : undefined;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-xl font-semibold tracking-tight">
          {LEDGER_GOALS_SUMMARY_COPY.title}
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onAddBudget}>
            {LEDGER_GOALS_SUMMARY_COPY.addBudgetButton}
          </Button>
          <Button variant="outline" size="sm" onClick={onAddGoal}>
            {LEDGER_GOALS_SUMMARY_COPY.addGoalButton}
          </Button>
        </div>
      </div>
      {isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        !hideList && (
          <>
            <SavingsGoalListView
              cashCap={cashCap}
              goals={openGoals}
              budgets={budgets}
              limit={hasBudgets ? undefined : LEDGER_PAGE_GOAL_LIMIT}
              onDelete={onDeleteGoal}
              onEdit={onEditGoal}
              onReorder={onReorderGoal}
            />
            {moreGoalsLedgerId !== undefined && (
              <Link
                href={goalsHref(moreGoalsLedgerId)}
                className="self-end text-sm font-medium text-primary hover:underline"
              >
                {LEDGER_GOALS_SUMMARY_COPY.seeAllLink(openGoals.length)}
              </Link>
            )}
          </>
        )
      )}
    </section>
  );
}
