"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";

import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import { BudgetGroupRow } from "@/components/savings-goals/SavingsGoalList/BudgetGroupRow";
import { GoalsTableHead } from "@/components/savings-goals/SavingsGoalList/GoalsTableHead";
import type {
  GoalsTableContent,
  SavingsGoalListBudgets,
} from "@/components/savings-goals/SavingsGoalList/savings-goal-list-types";
import { SortableGroup } from "@/components/savings-goals/SavingsGoalList/SortableGroup";
import { SavingsGoalListItem } from "@/components/savings-goals/SavingsGoalListItem";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal";
import { Card } from "@/components/ui/card";
import { compareMonthlyCost } from "@/lib/budgets/monthly-cost-order";
import { type FundedGoal, isBill } from "@/lib/firebase/schema/savings-goals";
import { groupRanks, reorderedPriorities } from "@/lib/goal-reorder";
import type { GoalEtas } from "@/lib/ledger-goal-etas";

export interface SavingsGoalListViewProps {
  /** Never a budget: those come in `budgets`. */
  goals: FundedGoal[];
  /** Each open goal's expected funding date (`ledgerGoalEtas`, #1067). */
  goalEtas?: GoalEtas;
  /** The goals' ledger: targets above its cash cap show a warning. */
  ledger?: CashCapLedger;
  /** The ledger's budgets and its Bills, which are budgets too. */
  budgets?: SavingsGoalListBudgets;
  /**
   * Which of them to list (#1346, #1446). Goals go by their priority, which a
   * drag changes. Bills and budgets go by what they cost (`compareMonthlyCost`)
   * and can't be moved.
   */
  lists?: GoalsTableContent;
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
  /** Saves a goal dropped in a new place: `order` is the goals' ids (#1171). */
  onReorder: (goalId: string, order: readonly string[]) => Promise<void>;
}

/** A move still saving: the dropped id and the goals' order (#864). */
interface PendingMove {
  movedId: string;
  order: readonly string[];
}

/**
 * `goals` with the priorities `pending` will save, so the rows and their
 * numbers show the result before it lands.
 */
function withPendingMove(
  goals: FundedGoal[],
  pending: PendingMove | undefined,
): FundedGoal[] {
  const priorities =
    pending === undefined
      ? undefined
      : reorderedPriorities(goals, pending.movedId, pending.order);
  return priorities === undefined
    ? goals
    : goals.map((goal) => ({
        ...goal,
        priority: priorities.get(goal.id) ?? goal.priority,
      }));
}

const EMPTY_MESSAGES = {
  bills: SAVINGS_GOAL_LIST_COPY.emptyBillsMessage,
  budgets: SAVINGS_GOAL_LIST_COPY.emptyBudgetsMessage,
  goals: SAVINGS_GOAL_LIST_COPY.emptyGoalsMessage,
} satisfies Record<GoalsTableContent, string>;

export function SavingsGoalListView({
  goals,
  goalEtas,
  ledger,
  budgets,
  lists = "goals",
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
  // One row of the table swiped open at a time.
  const swipeRow = useSwipeOpenRow();
  const shownBudgets =
    budgets === undefined || lists === "goals"
      ? []
      : budgets.items
          .filter((budget) => isBill(budget) === (lists === "bills"))
          .sort(compareMonthlyCost);
  const goalItems = withPendingMove(goals, pendingMove).toSorted(
    (a, b) => a.priority - b.priority,
  );
  // The # column numbers the goals from 1, whatever is stored (#1064).
  const ranks = groupRanks(goalItems);
  const shownGoals = lists === "goals" ? goalItems.slice(0, limit) : [];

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

  return shownBudgets.length + shownGoals.length === 0 ? (
    <p className="py-8 text-center text-muted-foreground">
      {EMPTY_MESSAGES[lists]}
    </p>
  ) : (
    // The card is a size container, so the table's narrow layout follows
    // the card's width, not the viewport's (#1262). Should a wide table be
    // wider than its card, it scrolls inside the card like the transactions
    // do, with the actions column pinned to the card's right edge (#826).
    // The card clips the cells a swipe slides past its left edge.
    <Card className="@container overflow-hidden">
      <div className="relative overflow-x-auto" data-goals-scroller>
        <table className="w-full">
          <GoalsTableHead lists={lists} />
          {/* A budget is only listed when `budgets` is given. */}
          {budgets !== undefined && shownBudgets.length > 0 && (
            <tbody>
              {shownBudgets.map((budget) => (
                <BudgetGroupRow
                  key={budget.id}
                  budget={budget}
                  budgets={budgets}
                  ledger={ledger}
                  swipe={swipeRow(budget.id)}
                  onDelete={onDelete}
                />
              ))}
            </tbody>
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
                  eta={goalEtas?.get(goal.id)}
                  goal={goal}
                  ledger={ledger}
                  rank={ranks.get(goal.id) ?? 0}
                  onDelete={onDelete}
                  onEdit={onEdit}
                  onLoadAlreadySaved={onLoadAlreadySaved}
                  removedOutright={budgets?.unused?.has(goal.id) ?? false}
                  drag={drag}
                  swipe={swipeRow(goal.id)}
                />
              )}
            />
          )}
        </table>
      </div>
    </Card>
  );
}
