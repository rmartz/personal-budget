"use client";

import { Pencil, Wallet } from "lucide-react";

import { BudgetDialog } from "@/components/budgets/BudgetDialog";
import { BudgetDeleteDialog } from "@/components/budgets/BudgetListItem/BudgetDeleteDialog";
import { BUDGET_LIST_ITEM_COPY as COPY } from "@/components/budgets/BudgetListItem/BudgetListItem.copy";
import { BudgetRowAmounts } from "@/components/budgets/BudgetListItem/BudgetRowAmounts";
import { BudgetRowProgress } from "@/components/budgets/BudgetListItem/BudgetRowProgress";
import { HOVER_ROW_ACTIONS_CELL } from "@/components/row-actions/hover-row-actions";
import {
  GOALS_ACTIONS_CELL,
  GOALS_ACTIONS_PANEL,
  GOALS_CELL,
  GOALS_NARROW_ONLY,
  GOALS_WIDE_ONLY_CELL,
} from "@/components/savings-goals/goals-table";
import {
  DRAGGING_ROW,
  type RowDrag,
} from "@/components/savings-goals/row-drag";
import { SavingsGoalActionsMenu } from "@/components/savings-goals/SavingsGoalActionsMenu";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  type SwipeOpenRowProps,
} from "@/components/swipe-reveal/SwipeReveal";
import { SwipeRevealRow } from "@/components/swipe-reveal/SwipeRevealRow";
import { Button } from "@/components/ui/button";
import { computeBudgetFigures } from "@/lib/budgets/budget-figures";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { BudgetInput } from "@/services/budgets";

export interface BudgetListItemViewProps {
  budget: FundedBudget;
  /** The budget's ledger: an amount above its cash cap shows the goals' notice. */
  ledger?: CashCapLedger;
  /** Everything spent from it: the ledger expenses naming it. */
  spentAmount: number;
  /** What it has spent in `month` (#1156). */
  spentThisMonthAmount: number;
  /**
   * No transaction names it, so deleting it removes it as if it never
   * existed (#1068); the delete dialog says so.
   */
  removedOutright?: boolean;
  /** The current month, as `YYYY-MM`: what it collects in it is for next. */
  month: string;
  /** Its place among the ledger's budgets, 1 the first (#1064). */
  rank: number;
  /** Its drag handle and position, in a list it can be dragged in (#1171). */
  drag?: RowDrag;
  /** Whether a swipe has revealed its actions, kept by its list. */
  swipe: SwipeOpenRowProps;
  deleteDialogOpen: boolean;
  editDialogOpen: boolean;
  onDeleteDialogOpenChange: (open: boolean) => void;
  onEditDialogOpenChange: (open: boolean) => void;
  onDeleteConfirm: () => void;
  onEdit: (id: string, data: BudgetInput) => Promise<void>;
}

/**
 * A budget's row in a ledger's list of budgets and goals (#759): what it can
 * spend this month and how much of that it carried over, what it is
 * collecting for next month, and its monthly amount and carryover cap,
 * never a warning. It shares the goal rows' columns and ⋯ menu, and is
 * listed ahead of them, reordered only among the budgets (#1064). On a
 * touch screen a left swipe reveals Edit and Delete, and in a narrow card
 * its bar and amounts show under its name (#1262).
 */
export function BudgetListItemView({
  budget,
  ledger,
  spentAmount,
  spentThisMonthAmount,
  removedOutright = false,
  month,
  rank,
  drag,
  swipe,
  deleteDialogOpen,
  editDialogOpen,
  onDeleteDialogOpenChange,
  onEditDialogOpenChange,
  onDeleteConfirm,
  onEdit,
}: BudgetListItemViewProps) {
  const cashCap = ledger?.cashCap;
  const figures = computeBudgetFigures(
    budget,
    spentAmount,
    month,
    spentThisMonthAmount,
  );
  const carriedOver = formatCurrency(figures.carriedOverAmount);

  return (
    <SwipeRevealRow
      ref={drag?.setRowRef}
      style={drag?.rowStyle}
      actions={editDeleteActions({
        onEdit: () => {
          onEditDialogOpenChange(true);
        },
        onDelete: () => {
          onDeleteDialogOpenChange(true);
        },
      })}
      open={swipe.open}
      onOpenChange={swipe.onOpenChange}
      className={cn(
        "group border-b last:border-b-0 hover:bg-muted/30",
        drag?.isDragging === true && DRAGGING_ROW,
      )}
    >
      <td className="w-0 p-0 pl-1">{drag?.handle}</td>
      <td
        className={cn(
          GOALS_WIDE_ONLY_CELL,
          "text-center text-sm text-muted-foreground",
        )}
      >
        {rank}
      </td>
      <td className={cn(GOALS_CELL, "font-medium")}>
        <span className="inline-flex items-center gap-2">
          <Wallet
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="sr-only">{COPY.screenReaderPrefix}</span>
          {budget.name}
        </span>
        <div
          className={cn(GOALS_NARROW_ONLY, "flex-col items-start gap-1.5")}
          data-budget-narrow-details
        >
          <BudgetRowProgress budget={budget} figures={figures} narrow />
          <BudgetRowAmounts budget={budget} cashCap={cashCap} narrow />
        </div>
      </td>
      <td className={cn(GOALS_CELL, "text-right text-sm")}>
        <div className="flex flex-col items-end gap-1">
          <span>{formatCurrency(figures.availableAmount)}</span>
          {/* The part it carried over, which its carryover cap limits
              (#1156). In a tablet-width card it wraps, so the table fits
              beside its actions' column (#1302). */}
          {figures.carriedOverAmount > 0 && (
            <span className="text-xs text-muted-foreground @4xl:whitespace-nowrap">
              {COPY.carriedOverLabel({ amount: carriedOver })}
            </span>
          )}
        </div>
      </td>
      <td className={GOALS_WIDE_ONLY_CELL}>
        <BudgetRowProgress budget={budget} figures={figures} />
      </td>
      <td className={cn(GOALS_WIDE_ONLY_CELL, "text-right text-sm")}>
        <BudgetRowAmounts budget={budget} cashCap={cashCap} />
      </td>
      {/* The goal rows' hover-only actions (#826, #959). Touch screens
          swipe to them, the buttons kept for keyboards and screen readers,
          so the cell has no width there until one takes focus. */}
      <td
        className={cn(
          GOALS_ACTIONS_CELL,
          "px-1 py-3 pointer-coarse:px-0",
          HOVER_ROW_ACTIONS_CELL,
        )}
        data-goals-actions-cell
      >
        <div className={cn("flex items-center gap-1", GOALS_ACTIONS_PANEL)}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={COPY.editAriaLabel({ name: budget.name })}
            className={HIDDEN_ON_TOUCH_SCREENS}
            onClick={() => {
              onEditDialogOpenChange(true);
            }}
          >
            <Pencil className="size-4" />
          </Button>
          <BudgetDialog
            open={editDialogOpen}
            onOpenChange={onEditDialogOpenChange}
            budget={{
              monthlyAmount: budget.monthlyAmount,
              name: budget.name,
              ...(budget.targetAmount !== undefined
                ? { targetAmount: budget.targetAmount }
                : {}),
            }}
            onSubmit={(data) => onEdit(budget.id, data)}
            ledger={ledger}
          />
          <SavingsGoalActionsMenu
            triggerClassName={HIDDEN_ON_TOUCH_SCREENS}
            onDeleteMenuClick={() => {
              onDeleteDialogOpenChange(true);
            }}
          />
          <BudgetDeleteDialog
            open={deleteDialogOpen}
            removedOutright={removedOutright}
            onConfirm={onDeleteConfirm}
            onOpenChange={onDeleteDialogOpenChange}
          />
        </div>
      </td>
    </SwipeRevealRow>
  );
}
