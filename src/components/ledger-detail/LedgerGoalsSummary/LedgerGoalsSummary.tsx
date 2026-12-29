"use client";

import Link from "next/link";
import { useId } from "react";

import { goalsHref } from "@/components/goals/goals-href";
import { LEDGER_GOALS_SUMMARY_COPY } from "@/components/ledger-detail/copy";
import {
  type SavingsGoalListBudgets,
  SavingsGoalListView,
} from "@/components/savings-goals";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { SectionHeader } from "@/components/section-header/SectionHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalEtas } from "@/lib/ledger-goal-etas";

/** How many of a ledger's open goals its page shows (#869). */
export const LEDGER_PAGE_GOAL_LIMIT = 3;

export interface LedgerGoalsSummaryProps {
  /** Show a placeholder while the goals load. */
  isLoading?: boolean;
  /** The page's ledger: targets above its cash cap show a warning. */
  ledger?: CashCapLedger;
  /** The ledger's open goals; the top ones by priority are shown. */
  openGoals: FundedGoal[];
  /** Each open goal's expected funding date (`ledgerGoalEtas`, #1067). */
  goalEtas?: GoalEtas;
  /** The ledger's open budgets, listed ahead of the goals (#1064). */
  budgets?: SavingsGoalListBudgets;
  /** Leave the list out, as after a failed load with nothing to show. */
  hideList?: boolean;
  /** Opens Add bill (#1291); without it, no button. */
  onAddBill?: () => void;
  onAddBudget: () => void;
  onAddGoal: () => void;
  onDeleteGoal: (id: string) => void;
  onEditGoal: (
    id: string,
    data: { name: string; openingAmount?: number; targetAmount: number },
  ) => Promise<void>;
  /** Loads a goal's "Already saved" (#849) limit when its edit opens. */
  onLoadAlreadySaved?: LoadAlreadySaved;
  onReorderGoal: (goalId: string, order: readonly string[]) => Promise<void>;
}

/**
 * The ledger page's budgets and goals, the budgets first (#1064):
 * its top open goals, with their row actions, and a link to the rest on the
 * Goals page (#869). A ledger with budgets lists everything: the Goals page
 * doesn't list budgets yet, so a budget past the limit would be out of
 * reach.
 */
export function LedgerGoalsSummary({
  isLoading = false,
  ledger,
  openGoals,
  goalEtas,
  budgets,
  hideList = false,
  onAddBill,
  onAddBudget,
  onAddGoal,
  onDeleteGoal,
  onEditGoal,
  onLoadAlreadySaved,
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
      <SectionHeader
        actions={
          // The same size as the page header's Add expense and Add deposit
          // (#1072).
          <>
            {onAddBill !== undefined && (
              <Button variant="outline" onClick={onAddBill}>
                {LEDGER_GOALS_SUMMARY_COPY.addBillButton}
              </Button>
            )}
            <Button variant="outline" onClick={onAddBudget}>
              {LEDGER_GOALS_SUMMARY_COPY.addBudgetButton}
            </Button>
            <Button onClick={onAddGoal}>
              {LEDGER_GOALS_SUMMARY_COPY.addGoalButton}
            </Button>
          </>
        }
      >
        <h2 id={headingId} className="text-xl font-semibold tracking-tight">
          {LEDGER_GOALS_SUMMARY_COPY.title}
        </h2>
      </SectionHeader>
      {isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        !hideList && (
          <>
            <SavingsGoalListView
              goals={openGoals}
              goalEtas={goalEtas}
              ledger={ledger}
              budgets={budgets}
              limit={hasBudgets ? undefined : LEDGER_PAGE_GOAL_LIMIT}
              onDelete={onDeleteGoal}
              onEdit={onEditGoal}
              onLoadAlreadySaved={onLoadAlreadySaved}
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
