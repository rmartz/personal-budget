"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";

import { BillListItem } from "@/components/bills/BillListItem";
import { BudgetListItem } from "@/components/budgets/BudgetListItem";
import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import type { LoadAlreadySaved } from "@/components/savings-goals/EditSavingsGoalDialog";
import { GoalsTableHead } from "@/components/savings-goals/SavingsGoalList/GoalsTableHead";
import { SortableGroup } from "@/components/savings-goals/SavingsGoalList/SortableGroup";
import { SavingsGoalListItem } from "@/components/savings-goals/SavingsGoalListItem";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal";
import { Card } from "@/components/ui/card";
import type { NewBillInput } from "@/lib/bills/bill-input";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type {
  FundedBudget,
  FundedGoal,
} from "@/lib/firebase/schema/savings-goals";
import { groupRanks, reorderedPriorities } from "@/lib/goal-reorder";
import type { GoalEtas } from "@/lib/ledger-goal-etas";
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
  /** Its Bills' row facts and edit (#1291): a budget among them is a Bill's row. */
  bills?: SavingsGoalListBills;
}

/** What a Bill's row needs beyond a budget's (#1291). */
export interface SavingsGoalListBills {
  /** Each Bill's row facts (`billRowFacts`), keyed by its id. */
  facts: ReadonlyMap<string, BillRowFacts>;
  /** The month the rows' monthly hints start from (`hintMonth`). */
  hintMonth: string;
  /** For the edit dialog's "Paid from"; undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
  cards: CreditCard[] | undefined;
  onEdit: (id: string, input: NewBillInput) => Promise<void>;
}

export interface SavingsGoalListViewProps {
  /** Never a budget: those come in `budgets`. */
  goals: FundedGoal[];
  /** Each open goal's expected funding date (`ledgerGoalEtas`, #1067). */
  goalEtas?: GoalEtas;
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
  goalEtas,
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
  // One row of the table swiped open at a time, budget or goal.
  const swipeRow = useSwipeOpenRow();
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
    // The card is a size container, so the table's narrow layout follows
    // the card's width, not the viewport's (#1262). Should a wide table be
    // wider than its card, it scrolls inside the card like the transactions
    // do, with the actions column pinned to the card's right edge (#826).
    // The card clips the cells a swipe slides past its left edge.
    <Card className="@container overflow-hidden">
      <div className="relative overflow-x-auto" data-goals-scroller>
        <table className="w-full">
          <GoalsTableHead listsBudgets={listsBudgets} />
          {/* A budget is only listed when `budgets` is given. */}
          {budgets !== undefined && listsBudgets && (
            <SortableGroup
              items={budgetItems}
              groupIds={budgetItems.map((budget) => budget.id)}
              disabled={reorderSaving}
              onMove={(id, order) => {
                void handleMove(id, order);
              }}
              renderRow={(budget, drag) => {
                const billFacts = budgets.bills?.facts.get(budget.id);
                return budgets.bills !== undefined &&
                  billFacts !== undefined ? (
                  <BillListItem
                    bill={budget}
                    facts={billFacts}
                    hintMonth={budgets.bills.hintMonth}
                    rank={ranks.get(budget.id) ?? 0}
                    accounts={budgets.bills.accounts}
                    cards={budgets.bills.cards}
                    onDelete={onDelete}
                    onEdit={budgets.bills.onEdit}
                    drag={drag}
                    swipe={swipeRow(budget.id)}
                  />
                ) : (
                  <BudgetListItem
                    budget={budget}
                    ledger={ledger}
                    rank={ranks.get(budget.id) ?? 0}
                    spentAmount={budgets.spent[budget.id] ?? 0}
                    spentThisMonthAmount={
                      budgets.spentThisMonth[budget.id] ?? 0
                    }
                    removedOutright={budgets.unused?.has(budget.id) ?? false}
                    onDelete={onDelete}
                    onEdit={budgets.onEdit}
                    drag={drag}
                    swipe={swipeRow(budget.id)}
                  />
                );
              }}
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
