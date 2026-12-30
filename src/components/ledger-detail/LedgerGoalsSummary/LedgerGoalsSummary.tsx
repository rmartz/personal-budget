"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { goalsHref } from "@/components/goals/goals-href";
import { LEDGER_GOALS_SUMMARY_COPY } from "@/components/ledger-detail/copy";
import {
  defaultLedgerTab,
  isLedgerTab,
  type LedgerTab,
} from "@/components/ledger-detail/ledger-tab";
import {
  type SavingsGoalListBudgets,
  SavingsGoalListView,
} from "@/components/savings-goals";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { SectionHeader } from "@/components/section-header/SectionHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TabsList, TabsPanel, TabsRoot, TabsTab } from "@/components/ui/tabs";
import { type FundedGoal, isBill } from "@/lib/firebase/schema/savings-goals";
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
  /**
   * The ledger's open budgets, listed ahead of the goals (#1064), and its
   * Bills, which are budgets too, on their own tab (#1346).
   */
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
  /** The tab the URL names; without one, `defaultLedgerTab`. */
  tab?: LedgerTab;
  /** Called with the tab the user picks; the page puts it in the URL. */
  onTabChange?: (tab: LedgerTab) => void;
}

/**
 * What a ledger funds, on two tabs, so many Bills never bury the rest
 * (#1346). One has its budgets and goals, the budgets first (#1064): its top
 * open goals, with their row actions, and a link to the rest on the Goals
 * page (#869). With budgets it lists everything: the Goals page doesn't list
 * budgets yet, so a budget past the limit would be out of reach. The other
 * has its Bills, and is marked while a Bill's next payment would take the
 * ledger's cash below zero. The buttons add any kind from either tab.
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
  tab,
  onTabChange,
}: LedgerGoalsSummaryProps) {
  const headingId = useId();
  // Without a handler (stories, tests) the tabs still switch locally.
  const [localTab, setLocalTab] = useState(tab);
  const billCount = budgets?.items.filter(isBill).length ?? 0;
  const budgetCount = (budgets?.items.length ?? 0) - billCount;
  const counts = {
    bills: billCount,
    "budgets-goals": budgetCount + openGoals.length,
  };
  const shownTab =
    (onTabChange === undefined ? localTab : tab) ?? defaultLedgerTab(counts);
  const overdrawingCount = [...(budgets?.bills?.facts.values() ?? [])].filter(
    ({ overdraws }) => overdraws,
  ).length;
  const hasBudgets = budgetCount > 0;
  // The goals carry their ledger, so the link needs no ledger to have loaded.
  const moreGoalsLedgerId =
    !hasBudgets && openGoals.length > LEDGER_PAGE_GOAL_LIMIT
      ? openGoals[0]?.ledgerId
      : undefined;

  const listProps = {
    budgets,
    goalEtas,
    goals: openGoals,
    ledger,
    onDelete: onDeleteGoal,
    onEdit: onEditGoal,
    onLoadAlreadySaved,
    onReorder: onReorderGoal,
  };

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
          <TabsRoot
            value={shownTab}
            onValueChange={(value) => {
              if (isLedgerTab(value)) (onTabChange ?? setLocalTab)(value);
            }}
            className="flex flex-col gap-4"
          >
            <TabsList aria-label={LEDGER_GOALS_SUMMARY_COPY.tabsLabel}>
              <TabsTab value="budgets-goals">
                {LEDGER_GOALS_SUMMARY_COPY.budgetsGoalsTab({
                  count: counts["budgets-goals"],
                })}
              </TabsTab>
              <TabsTab
                value="bills"
                className="inline-flex items-center gap-1.5"
              >
                {LEDGER_GOALS_SUMMARY_COPY.billsTab({ count: counts.bills })}
                {/* No InfoTooltip: a tab is a button, which can't hold
                    another. The Bill's own row explains. */}
                {overdrawingCount > 0 && (
                  <>
                    <TriangleAlert
                      aria-hidden="true"
                      data-icon="warning"
                      className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                    />
                    <span className="sr-only">
                      {LEDGER_GOALS_SUMMARY_COPY.billsTabWarning({
                        count: overdrawingCount,
                      })}
                    </span>
                  </>
                )}
              </TabsTab>
            </TabsList>
            <TabsPanel value="budgets-goals" className="flex flex-col gap-4">
              <SavingsGoalListView
                {...listProps}
                limit={hasBudgets ? undefined : LEDGER_PAGE_GOAL_LIMIT}
              />
              {moreGoalsLedgerId !== undefined && (
                <Link
                  href={goalsHref(moreGoalsLedgerId)}
                  className="self-end text-sm font-medium text-primary hover:underline"
                >
                  {LEDGER_GOALS_SUMMARY_COPY.seeAllLink(openGoals.length)}
                </Link>
              )}
            </TabsPanel>
            <TabsPanel value="bills">
              <SavingsGoalListView {...listProps} lists="bills" />
            </TabsPanel>
          </TabsRoot>
        )
      )}
    </section>
  );
}
