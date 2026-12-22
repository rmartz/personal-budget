"use client";

import { useRef, useState } from "react";

import { BudgetListItem } from "@/components/budgets/BudgetListItem";
import { HOVER_ROW_ACTIONS_CELL } from "@/components/row-actions/hover-row-actions";
import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import { SavingsGoalListItem } from "@/components/savings-goals/SavingsGoalListItem";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { Card } from "@/components/ui/card";
import {
  type FundedBudget,
  type FundedGoal,
  isBudget,
  isGoalNotBudget,
} from "@/lib/firebase/schema/savings-goals";
import { cn } from "@/lib/utils";
import type { BudgetInput } from "@/services/budgets";

/** A ledger's budgets, listed among its goals in one priority order (#759). */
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
   * The ledger's budgets, if they are listed too. They share the goals'
   * priority order, so they are listed among them, and delete and move like
   * them.
   */
  budgets?: SavingsGoalListBudgets;
  /**
   * Show only the first this many goals in priority order: a positive whole
   * number. The last one shown can still move down, swapping with the first
   * hidden goal.
   */
  limit?: number;
  onDelete: (id: string) => void;
  onEdit: (
    id: string,
    data: { name: string; openingAmount?: number; targetAmount: number },
  ) => Promise<void>;
  /** Loads a goal's "Already saved" (#849) limit when its edit opens. */
  onLoadAlreadySaved?: LoadAlreadySaved;
  onReorder: (goalId: string, swapWithId: string) => Promise<void>;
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
  const sorted = [...goals, ...(budgets?.items ?? [])].sort(
    (a, b) => a.priority - b.priority,
  );
  // One swap at a time (#864). While a swap saves, the rows still show the
  // old order, so a second move would undo it or swap with a stale
  // neighbour. Every goal's move items are disabled until it settles. The
  // ref turns away a second click even before the disabled state renders.
  const reorderSavingRef = useRef(false);
  const [reorderSaving, setReorderSaving] = useState(false);

  async function handleReorder(goalId: string, swapWithId: string) {
    if (reorderSavingRef.current) return;
    reorderSavingRef.current = true;
    setReorderSaving(true);
    try {
      await onReorder(goalId, swapWithId);
    } finally {
      reorderSavingRef.current = false;
      setReorderSaving(false);
    }
  }
  const shown = limit === undefined ? sorted : sorted.slice(0, limit);
  const listsBudgets = (budgets?.items.length ?? 0) > 0;

  return sorted.length === 0 ? (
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
          <tbody>
            {shown.map((goal, index) => {
              const isFirst = index === 0;
              const isLast = index === sorted.length - 1;
              const prevGoal = isFirst ? undefined : sorted[index - 1];
              const nextGoal = isLast ? undefined : sorted[index + 1];

              // A budget is only listed when `budgets` is given.
              return budgets !== undefined && isBudget(goal) ? (
                <BudgetListItem
                  key={goal.id}
                  budget={goal}
                  ledger={ledger}
                  spentAmount={budgets.spent[goal.id] ?? 0}
                  spentThisMonthAmount={budgets.spentThisMonth[goal.id] ?? 0}
                  removedOutright={budgets.unused?.has(goal.id) ?? false}
                  prevId={prevGoal?.id}
                  nextId={nextGoal?.id}
                  onDelete={onDelete}
                  onEdit={budgets.onEdit}
                  onReorder={handleReorder}
                  reorderDisabled={reorderSaving}
                />
              ) : (
                isGoalNotBudget(goal) && (
                  <SavingsGoalListItem
                    key={goal.id}
                    goal={goal}
                    ledger={ledger}
                    onDelete={onDelete}
                    onEdit={onEdit}
                    onLoadAlreadySaved={onLoadAlreadySaved}
                    removedOutright={budgets?.unused?.has(goal.id) ?? false}
                    onReorder={handleReorder}
                    reorderDisabled={reorderSaving}
                    isFirst={isFirst}
                    isLast={isLast}
                    prevGoalId={prevGoal?.id}
                    nextGoalId={nextGoal?.id}
                  />
                )
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
