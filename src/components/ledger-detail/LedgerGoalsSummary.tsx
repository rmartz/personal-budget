"use client";

import Link from "next/link";

import { LEDGER_GOALS_SUMMARY_COPY } from "@/components/ledger-detail/copy";
import { SavingsGoalListView } from "@/components/savings-goals";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/** How many of a ledger's open goals its page shows (#869). */
export const LEDGER_PAGE_GOAL_LIMIT = 3;

export interface LedgerGoalsSummaryProps {
  cashCap?: number;
  /** Show a placeholder while the goals load. */
  isLoading?: boolean;
  /** The ledger, for the link to its goals; unknown while it loads. */
  ledgerId: string | undefined;
  /** The ledger's open goals; the top ones by priority are shown. */
  openGoals: FundedSavingsGoal[];
  /** Leave the list out, as after a failed load with nothing to show. */
  hideList?: boolean;
  onAddGoal: () => void;
  onDeleteGoal: (id: string) => void;
  onEditGoal: (
    id: string,
    data: { name: string; targetAmount: number },
  ) => Promise<void>;
  onReorderGoal: (goalId: string, swapWithId: string) => Promise<void>;
}

/**
 * The ledger page's goals: its top open goals by priority, with their row
 * actions, and a link to the rest on the Goals page (#869).
 */
export function LedgerGoalsSummary({
  cashCap,
  isLoading = false,
  ledgerId,
  openGoals,
  hideList = false,
  onAddGoal,
  onDeleteGoal,
  onEditGoal,
  onReorderGoal,
}: LedgerGoalsSummaryProps) {
  const hasMore =
    ledgerId !== undefined && openGoals.length > LEDGER_PAGE_GOAL_LIMIT;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">
          {LEDGER_GOALS_SUMMARY_COPY.title}
        </h2>
        <Button variant="outline" size="sm" onClick={onAddGoal}>
          {LEDGER_GOALS_SUMMARY_COPY.addGoalButton}
        </Button>
      </div>
      {isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        !hideList && (
          <>
            <SavingsGoalListView
              cashCap={cashCap}
              goals={openGoals}
              limit={LEDGER_PAGE_GOAL_LIMIT}
              onDelete={onDeleteGoal}
              onEdit={onEditGoal}
              onReorder={onReorderGoal}
            />
            {hasMore && (
              <Link
                href={`/goals?ledger=${encodeURIComponent(ledgerId)}`}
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
