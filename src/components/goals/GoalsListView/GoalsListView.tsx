"use client";

import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { GOALS_LIST_COPY } from "@/components/goals/copy";
import { GoalCard } from "@/components/goals/GoalCard";
import {
  DEFAULT_GOALS_STATUS,
  type GoalsStatus,
  isGoalsStatus,
} from "@/components/goals/goals-href";
import { GoalsLedgerFilterNotice } from "@/components/goals/GoalsLedgerFilterNotice";
import { SectionHeader } from "@/components/section-header/SectionHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TabsList, TabsPanel, TabsRoot, TabsTab } from "@/components/ui/tabs";
import {
  type FundedGoal,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { groupRanks } from "@/lib/goal-reorder";
import { summarizeOpenGoals } from "@/lib/open-goals";

export interface GoalsListViewProps {
  goals: FundedGoal[];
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
  /** Opens New goal; leave out for no Add goal button (#1115). */
  onAddGoal?: () => void;
}

interface GoalGridProps {
  emptyMessage: string;
  goals: FundedGoal[];
  ledgerCashCaps: Record<string, number>;
  ledgerNames: Record<string, string>;
  /** Each open goal's rank among its ledger's open goals (`openGoalRanks`). */
  ranks: ReadonlyMap<string, number>;
}

/**
 * Each open goal's rank among its own ledger's open goals, as the ledger's
 * Budgets & Goals list numbers them (`groupRanks`), so both show one number.
 */
function openGoalRanks(goals: FundedGoal[]): Map<string, number> {
  const open = goals.filter(isGoalOpen);
  return new Map(
    [...new Set(open.map((goal) => goal.ledgerId))].flatMap((ledgerId) => [
      ...groupRanks(open.filter((goal) => goal.ledgerId === ledgerId)),
    ]),
  );
}

function GoalGrid({
  emptyMessage,
  goals,
  ledgerCashCaps,
  ledgerNames,
  ranks,
}: GoalGridProps) {
  return goals.length === 0 ? (
    <p className="py-12 text-center text-muted-foreground">{emptyMessage}</p>
  ) : (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {goals.map((goal) => (
        <GoalCard
          key={goal.id}
          goal={goal}
          ledgerCashCap={ledgerCashCaps[goal.ledgerId]}
          ledgerName={ledgerNames[goal.ledgerId] ?? goal.ledgerId}
          rank={ranks.get(goal.id) ?? goal.priority}
        />
      ))}
    </div>
  );
}

export function GoalsListView({
  goals,
  ledgerCashCaps = {},
  ledgerNames,
  isLoading,
  error,
  ledgerFilter,
  status = DEFAULT_GOALS_STATUS,
  onStatusChange,
  onAddGoal,
}: GoalsListViewProps) {
  const shownGoals =
    ledgerFilter === undefined
      ? goals
      : goals.filter((goal) => goal.ledgerId === ledgerFilter);
  const { fullyFunded, openGoals } = summarizeOpenGoals(shownGoals);
  const ranks = openGoalRanks(goals);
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
            <GoalGrid
              emptyMessage={
                ledgerFilter === undefined
                  ? GOALS_LIST_COPY.emptyStateMessage
                  : GOALS_LIST_COPY.filterEmptyMessage
              }
              goals={openGoals}
              ledgerCashCaps={ledgerCashCaps}
              ledgerNames={ledgerNames}
              ranks={ranks}
            />
          </TabsPanel>
          <TabsPanel value="closed">
            <GoalGrid
              emptyMessage={GOALS_LIST_COPY.closedEmptyMessage}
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
