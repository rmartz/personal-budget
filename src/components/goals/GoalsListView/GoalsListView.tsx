"use client";

import { useState } from "react";

import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { GOALS_LIST_COPY } from "@/components/goals/copy";
import {
  DEFAULT_GOALS_STATUS,
  type GoalsStatus,
  isGoalsStatus,
} from "@/components/goals/goals-href";
import {
  DEFAULT_GOALS_SORT,
  type GoalsSort,
  openGoalRanks,
  sortGoals,
} from "@/components/goals/goals-sort";
import { GoalsLedgerFilterNotice } from "@/components/goals/GoalsLedgerFilterNotice";
import { GoalGrid } from "@/components/goals/GoalsListView/GoalGrid";
import { GoalsSortControl } from "@/components/goals/GoalsListView/GoalsSortControl";
import { SectionHeader } from "@/components/section-header/SectionHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TabsList, TabsPanel, TabsRoot, TabsTab } from "@/components/ui/tabs";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import type { GoalEtas } from "@/lib/ledger-goal-etas";
import { summarizeOpenGoals } from "@/lib/open-goals";

export interface GoalsListViewProps {
  goals: FundedGoal[];
  /** Each open goal's expected funding date (`ledgerGoalEtas`, #1067). */
  goalEtas?: GoalEtas;
  /** Each ledger's cash cap, by ledger id; a ledger without one is absent. */
  ledgerCashCaps?: Record<string, number>;
  ledgerNames: Record<string, string>;
  isLoading: boolean;
  error?: Error;
  /** Show only this ledger's goals, as `/goals?ledger=<id>` asks (#869). */
  ledgerFilter?: string;
  /** The goal status whose tab is shown, as `/goals?status=<status>` names it (#765). */
  status?: GoalsStatus;
  /** Called with the status of the tab the user picks; the page puts it in the URL. */
  onStatusChange?: (status: GoalsStatus) => void;
  /** How open goals are sorted, as `/goals?sort=<sort>` names it (#1067). */
  sort?: GoalsSort;
  /** Called with the sort the user picks; the page puts it in the URL. */
  onSortChange?: (sort: GoalsSort) => void;
  /** Opens New goal; leave out for no Add goal button (#1115). */
  onAddGoal?: () => void;
}

const NO_ETAS: GoalEtas = new Map();

export function GoalsListView({
  goals,
  goalEtas = NO_ETAS,
  ledgerCashCaps = {},
  ledgerNames,
  isLoading,
  error,
  ledgerFilter,
  status = DEFAULT_GOALS_STATUS,
  onStatusChange,
  sort = DEFAULT_GOALS_SORT,
  onSortChange,
  onAddGoal,
}: GoalsListViewProps) {
  // Without a handler (stories, tests) the sort still switches locally.
  const [localSort, setLocalSort] = useState(sort);
  const shownSort = onSortChange === undefined ? localSort : sort;
  const shownGoals =
    ledgerFilter === undefined
      ? goals
      : goals.filter((goal) => goal.ledgerId === ledgerFilter);
  const { fullyFunded, openGoals } = summarizeOpenGoals(shownGoals);
  const ranks = openGoalRanks(goals);
  const sortedOpenGoals = sortGoals({
    etas: goalEtas,
    goals: openGoals,
    ledgerNames,
    ranks,
    sort: shownSort,
  });
  // Most recently closed first.
  const closedGoals = shownGoals
    .filter((g) => !isGoalOpen(g))
    .sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? ""));

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb current={GOALS_LIST_COPY.title} />
      <SectionHeader
        className="items-start"
        actions={
          onAddGoal === undefined ? undefined : (
            <Button onClick={onAddGoal}>{GOALS_LIST_COPY.addGoalButton}</Button>
          )
        }
      >
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {GOALS_LIST_COPY.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {GOALS_LIST_COPY.tagline}
          </p>
          {!isLoading && error === undefined && (
            <p className="text-sm text-muted-foreground">
              {GOALS_LIST_COPY.goalCount(openGoals.length)}
              {" · "}
              {GOALS_LIST_COPY.fullyFundedCount(fullyFunded)}
            </p>
          )}
        </div>
      </SectionHeader>

      {ledgerFilter !== undefined && (
        <GoalsLedgerFilterNotice
          // Own keys only, so `?ledger=constructor` names no ledger.
          ledgerName={
            Object.hasOwn(ledgerNames, ledgerFilter)
              ? ledgerNames[ledgerFilter]
              : undefined
          }
          sort={shownSort}
          status={status}
        />
      )}

      {error !== undefined ? (
        <p className="py-12 text-center text-destructive">
          {GOALS_LIST_COPY.errorMessage}
        </p>
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Card className="h-40 p-4">
            <Skeleton className="h-full w-full" />
          </Card>
          <Card className="h-40 p-4">
            <Skeleton className="h-full w-full" />
          </Card>
        </div>
      ) : (
        <TabsRoot
          // Without a handler (stories, tests) the tabs still switch locally.
          value={onStatusChange === undefined ? undefined : status}
          defaultValue={status}
          onValueChange={(value) => {
            if (isGoalsStatus(value)) onStatusChange?.(value);
          }}
          className="flex flex-col gap-4"
        >
          <TabsList>
            <TabsTab value="open">
              {GOALS_LIST_COPY.openTab(openGoals.length)}
            </TabsTab>
            <TabsTab value="closed">
              {GOALS_LIST_COPY.closedTab(closedGoals.length)}
            </TabsTab>
          </TabsList>
          <TabsPanel value="open">
            <div className="flex flex-col gap-3">
              {openGoals.length > 1 && (
                <GoalsSortControl
                  sort={shownSort}
                  onSortChange={onSortChange ?? setLocalSort}
                />
              )}
              <GoalGrid
                emptyMessage={
                  ledgerFilter === undefined
                    ? GOALS_LIST_COPY.emptyStateMessage
                    : GOALS_LIST_COPY.filterEmptyMessage
                }
                etas={goalEtas}
                goals={sortedOpenGoals}
                ledgerCashCaps={ledgerCashCaps}
                ledgerNames={ledgerNames}
                ranks={ranks}
              />
            </div>
          </TabsPanel>
          <TabsPanel value="closed">
            <GoalGrid
              emptyMessage={GOALS_LIST_COPY.closedEmptyMessage}
              etas={goalEtas}
              goals={closedGoals}
              ledgerCashCaps={ledgerCashCaps}
              ledgerNames={ledgerNames}
              ranks={ranks}
            />
          </TabsPanel>
        </TabsRoot>
      )}
    </div>
  );
}
