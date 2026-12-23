"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";

import { BudgetListItem } from "@/components/budgets/BudgetListItem";
import { HOVER_ROW_ACTIONS_CELL } from "@/components/row-actions/hover-row-actions";
import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import { SortableGroup } from "@/components/savings-goals/SavingsGoalList/SortableGroup";
import { SavingsGoalListItem } from "@/components/savings-goals/SavingsGoalListItem";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { Card } from "@/components/ui/card";
import type {
  FundedBudget,
  FundedGoal,
} from "@/lib/firebase/schema/savings-goals";
import { groupRanks, reorderedPriorities } from "@/lib/goal-reorder";
import { cn } from "@/lib/utils";
import type { BudgetInput } from "@/services/budgets";

/** A ledger's budgets, listed ahead of its goals (#1064). */
export interface SavingsGoalListBudgets {
  items: FundedBudget[];
  /** What each has spent, keyed by its id (`budgetSpentAmounts`). */
  spent: Record<string, number>;
  /** What each has spent this month, keyed by its id (#1156). */
  spentThisMonth: Record<string, number>;
  /**
   * The budgets, and goals with money already saved (#849), that deleting
   * removes as if they never existed (#1068): still new, nothing names them.
   */
  unused?: ReadonlySet<string>;
  onEdit: (id: string, data: BudgetInput) => Promise<void>;
}

export interface SavingsGoalListViewProps {
  /** Never a budget: those come in `budgets`. */
  goals: FundedGoal[];
  /** The goals' ledger: targets above its cash cap show a warning. */
  ledger?: CashCapLedger;
  /**
   * The ledger's budgets, if they are listed too. They collect ahead of
   * every goal, so they are listed first, and reorder only among
   * themselves (#1064).
   */
  budgets?: SavingsGoalListBudgets;
  /**
   * Show only the first this many goals in priority order: a positive whole
   * number. A goal dragged within them keeps its place ahead of the hidden
   * ones.
   */
  limit?: number;
  onDelete: (id: string) => void;
  onEdit: (
    id: string,
    data: { name: string; openingAmount?: number; targetAmount: number },
  ) => Promise<void>;
  /** Loads a goal's "Already saved" (#849) limit when its edit opens. */
  onLoadAlreadySaved?: LoadAlreadySaved;
  /**
   * Saves a goal or budget dropped in a new place: `order` is its group's
   * ids, budgets or goals, in their new order (#1171).
   */
  onReorder: (goalId: string, order: readonly string[]) => Promise<void>;
}

function byPriority<T extends { priority: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.priority - b.priority);
}

/** A move still saving: the dropped id and its group's order (#864). */
interface PendingMove {
  movedId: string;
  order: readonly string[];
}

/**
 * `items` with the priorities `pending` will save, when it moves one of
 * them, so the rows and their numbers show the result before it lands.
 */
function withPendingMove<T extends { id: string; priority: number }>(
  items: T[],
  pending: PendingMove | undefined,
): T[] {
  const priorities =
    pending === undefined
      ? undefined
      : reorderedPriorities(items, pending.movedId, pending.order);
  return priorities === undefined
    ? items
    : items.map((item) => ({
        ...item,
        priority: priorities.get(item.id) ?? item.priority,
      }));
}

export function SavingsGoalListView({
  goals,
  ledger,
  budgets,
  limit,
  onDelete,
  onEdit,
  onLoadAlreadySaved,
  onReorder,
}: SavingsGoalListViewProps) {
  // One move at a time (#864): until it saves, the rows show the order it
  // will save (`pendingMove`) and none can be picked up. The ref turns away
  // a second drop even before the disabled state renders.
  const reorderSavingRef = useRef(false);
  const [pendingMove, setPendingMove] = useState<PendingMove>();
  const budgetItems = byPriority(
    withPendingMove(budgets?.items ?? [], pendingMove),
  );
  const goalItems = byPriority(withPendingMove(goals, pendingMove));
  // The # column numbers each group from 1 (#1064).
  const ranks = new Map([...groupRanks(budgetItems), ...groupRanks(goalItems)]);
  const shownGoals =
    limit === undefined ? goalItems : goalItems.slice(0, limit);
  const listsBudgets = budgetItems.length > 0;

  async function handleMove(goalId: string, order: string[]) {
    if (reorderSavingRef.current) return;
    reorderSavingRef.current = true;
    setPendingMove({ movedId: goalId, order });
    try {
      await onReorder(goalId, order);
    } catch {
      toast.error(SAVINGS_GOAL_LIST_COPY.reorderFailedToast);
    } finally {
      reorderSavingRef.current = false;
      setPendingMove(undefined);
    }
  }
  const reorderSaving = pendingMove !== undefined;

  return budgetItems.length + goalItems.length === 0 ? (
    <p className="py-8 text-center text-muted-foreground">
      {SAVINGS_GOAL_LIST_COPY.emptyStateMessage}
    </p>
  ) : (
    // On a phone the card is narrower than the table, so it scrolls
    // inside its card like the transactions do. The actions column stays
    // pinned to the card's right edge, so edit and the menu show without
    // scrolling (#826). The card is a size container, so the # column
    // follows the card's width, not the viewport's.
    <Card className="@container overflow-hidden">
      <div className="relative overflow-x-auto" data-goals-scroller>
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {/* The drag handles' column (#1171). */}
              <th className="w-0 p-0 pl-1">
                <span className="sr-only">
                  {SAVINGS_GOAL_LIST_COPY.columnReorder}
                </span>
              </th>
              <th className="hidden px-3 py-3 @xl:px-4 text-center @xl:table-cell">
                {SAVINGS_GOAL_LIST_COPY.columnPriority}
              </th>
              <th className="px-3 py-3 @xl:px-4">
                {listsBudgets
                  ? SAVINGS_GOAL_LIST_COPY.columnNameWithBudgets
                  : SAVINGS_GOAL_LIST_COPY.columnName}
              </th>
              <th className="px-3 py-3 @xl:px-4 text-right">
                {listsBudgets
                  ? SAVINGS_GOAL_LIST_COPY.columnAvailableWithBudgets
                  : SAVINGS_GOAL_LIST_COPY.columnFunded}
              </th>
              <th className="px-3 py-3 @xl:px-4">
                {SAVINGS_GOAL_LIST_COPY.columnProgress}
              </th>
              {/* Target comes last: what a goal has and how far along it
                  is matter most (#826 UAT). */}
              <th className="px-3 py-3 @xl:px-4 text-right">
                {listsBudgets
                  ? SAVINGS_GOAL_LIST_COPY.columnTargetWithBudgets
                  : SAVINGS_GOAL_LIST_COPY.columnTarget}
              </th>
              {/* The actions take no column width with a pointer that can
                  hover: they float over the row's end (#826 UAT). So the
                  heading is for screen readers only. On touch screens it
                  tops the narrow menu column, opaque so scrolled cells
                  don't show through. */}
              <th
                className={cn(
                  "sticky right-0 bg-card bg-linear-to-r from-muted/50 to-muted/50 p-0 shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.2)]",
                  HOVER_ROW_ACTIONS_CELL,
                )}
              >
                <span className="sr-only">
                  {SAVINGS_GOAL_LIST_COPY.columnActions}
                </span>
              </th>
            </tr>
          </thead>
          {/* A budget is only listed when `budgets` is given. */}
          {budgets !== undefined && listsBudgets && (
            <SortableGroup
              items={budgetItems}
              groupIds={budgetItems.map((budget) => budget.id)}
              disabled={reorderSaving}
              onMove={(id, order) => {
                void handleMove(id, order);
              }}
              renderRow={(budget, drag) => (
                <BudgetListItem
                  budget={budget}
                  ledger={ledger}
                  rank={ranks.get(budget.id) ?? 0}
                  spentAmount={budgets.spent[budget.id] ?? 0}
                  spentThisMonthAmount={budgets.spentThisMonth[budget.id] ?? 0}
                  removedOutright={budgets.unused?.has(budget.id) ?? false}
                  onDelete={onDelete}
                  onEdit={budgets.onEdit}
                  drag={drag}
                />
              )}
            />
          )}
          {shownGoals.length > 0 && (
            <SortableGroup
              items={shownGoals}
              groupIds={goalItems.map((goal) => goal.id)}
              disabled={reorderSaving}
              onMove={(id, order) => {
                void handleMove(id, order);
              }}
              renderRow={(goal, drag) => (
                <SavingsGoalListItem
                  goal={goal}
                  ledger={ledger}
                  rank={ranks.get(goal.id) ?? 0}
                  onDelete={onDelete}
                  onEdit={onEdit}
                  onLoadAlreadySaved={onLoadAlreadySaved}
                  removedOutright={budgets?.unused?.has(goal.id) ?? false}
                  drag={drag}
                />
              )}
            />
          )}
        </table>
      </div>
    </Card>
  );
}
