"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { goalsHref } from "@/components/goals/goals-href";
import { LEDGER_GOALS_SUMMARY_COPY } from "@/components/ledger-detail/copy";
import {
  defaultLedgerTab,
  isLedgerTab,
  type LedgerTab,
} from "@/components/ledger-detail/ledger-tab";
import { MonthlyTargetLine } from "@/components/ledger-detail/MonthlyTargetLine";
import {
  type SavingsGoalListBudgets,
  SavingsGoalListView,
} from "@/components/savings-goals";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { TabsList, TabsPanel, TabsRoot, TabsTab } from "@/components/ui/tabs";
import { type FundedGoal, isBill } from "@/lib/firebase/schema/savings-goals";
import type { GoalEtas } from "@/lib/ledger-goal-etas";
import { cn } from "@/lib/utils";

/** How many of a ledger's open goals its page shows (#869). */
const LEDGER_PAGE_GOAL_LIMIT = 3;

// Tighter on a phone, so all three fit on one line at 320px (#1446).
const TAB = "px-2 whitespace-nowrap sm:px-3";

export interface LedgerFundingTabsProps {
  /** The page's ledger: targets above its cash cap show a warning. */
  ledger?: CashCapLedger;
  /** The ledger's open goals; the top ones by priority are shown. */
  openGoals: FundedGoal[];
  /** Each open goal's expected funding date (`ledgerGoalEtas`, #1067). */
  goalEtas?: GoalEtas;
  /** The ledger's open budgets and its Bills, which are budgets too. */
  budgets?: SavingsGoalListBudgets;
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
 * What a ledger funds, a tab for each kind, so many of one never bury the
 * rest (#1346, #1446). The Bills tab is marked while a Bill's next payment
 * would take the ledger's cash below zero. The Goals tab has the top open
 * goals and a link to the rest on the Goals page (#869), or all of them when
 * the ledger has budgets. Mount it once the lists have loaded: it picks the
 * tab it opens on from them.
 */
export function LedgerFundingTabs({
  ledger,
  openGoals,
  goalEtas,
  budgets,
  onDeleteGoal,
  onEditGoal,
  onLoadAlreadySaved,
  onReorderGoal,
  tab,
  onTabChange,
}: LedgerFundingTabsProps) {
  // Without a handler (stories, tests) the tabs still switch locally.
  const [localTab, setLocalTab] = useState(tab);
  const billCount = budgets?.items.filter(isBill).length ?? 0;
  const budgetCount = (budgets?.items.length ?? 0) - billCount;
  const counts = {
    bills: billCount,
    budgets: budgetCount,
    goals: openGoals.length,
  };
  // Worked out once, so deleting a tab's last row never moves the user off it.
  const [openedOn] = useState(() => defaultLedgerTab(counts));
  const shownTab = (onTabChange === undefined ? localTab : tab) ?? openedOn;
  const overdrawingCount = [...(budgets?.bills?.facts.values() ?? [])].filter(
    ({ overdraws }) => overdraws,
  ).length;
  const targets = budgets?.monthlyTargets;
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
    <TabsRoot
      value={shownTab}
      onValueChange={(value) => {
        if (isLedgerTab(value)) (onTabChange ?? setLocalTab)(value);
      }}
      className="flex flex-col gap-4"
    >
      <TabsList
        aria-label={LEDGER_GOALS_SUMMARY_COPY.tabsLabel}
        className="gap-0 sm:gap-1"
      >
        <TabsTab
          value="bills"
          className={cn(TAB, "inline-flex items-center gap-1.5")}
        >
          {LEDGER_GOALS_SUMMARY_COPY.billsTab({ count: counts.bills })}
          {/* No InfoTooltip: a tab is a button, which can't hold another.
              The Bill's own row explains. */}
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
        <TabsTab value="budgets" className={TAB}>
          {LEDGER_GOALS_SUMMARY_COPY.budgetsTab({ count: counts.budgets })}
        </TabsTab>
        <TabsTab value="goals" className={TAB}>
          {LEDGER_GOALS_SUMMARY_COPY.goalsTab({ count: counts.goals })}
        </TabsTab>
      </TabsList>
      <TabsPanel value="bills" className="flex flex-col gap-4">
        {targets?.bills !== undefined && (
          <MonthlyTargetLine kind="bills" target={targets.bills} />
        )}
        <SavingsGoalListView {...listProps} lists="bills" />
      </TabsPanel>
      <TabsPanel value="budgets" className="flex flex-col gap-4">
        {targets?.budgets !== undefined && (
          <MonthlyTargetLine kind="budgets" target={targets.budgets} />
        )}
        <SavingsGoalListView {...listProps} lists="budgets" />
      </TabsPanel>
      <TabsPanel value="goals" className="flex flex-col gap-4">
        <SavingsGoalListView
          {...listProps}
          lists="goals"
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
    </TabsRoot>
  );
}
