"use client";

import { Pencil, Wallet } from "lucide-react";

import { BudgetDialog } from "@/components/budgets/BudgetDialog";
import { BUDGET_LIST_ITEM_COPY as COPY } from "@/components/budgets/BudgetListItem/BudgetListItem.copy";
import { GoalCashCapWarning } from "@/components/goals/GoalCashCapWarning";
import { InfoTooltip } from "@/components/info-tooltip";
import {
  HOVER_ROW_ACTIONS_CELL,
  HOVER_ROW_ACTIONS_PANEL,
} from "@/components/row-actions/hover-row-actions";
import {
  DRAGGING_ROW,
  type RowDrag,
} from "@/components/savings-goals/row-drag";
import { SavingsGoalActionsMenu } from "@/components/savings-goals/SavingsGoalActionsMenu";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import {
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import { computeBudgetFigures } from "@/lib/budgets/budget-figures";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import { isTargetAboveCashCap } from "@/lib/goal-progress";
import { cn } from "@/lib/utils";
import type { BudgetInput } from "@/services/budgets";

const CELL = "px-3 py-3 @xl:px-4";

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
 * listed ahead of them, reordered only among the budgets (#1064).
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
  const available = currencyFormatter.format(figures.availableAmount);
  const carriedOver = currencyFormatter.format(figures.carriedOverAmount);
  const collecting = currencyFormatter.format(figures.collectingAmount);
  // A budget with no cap (#1082) measures against its monthly amount.
  const cap =
    budget.targetAmount === undefined
      ? undefined
      : currencyFormatter.format(budget.targetAmount);
  const spentAhead = figures.spentAheadAmount > 0;
  const spentAheadText = currencyFormatter.format(figures.spentAheadAmount);
  const nextMonth = currencyFormatter.format(figures.nextMonthAmount);
  const barText =
    budget.monthlyAmount === undefined
      ? // Only a budget saved before allowances lacks a monthly amount, and
        // every such budget has a cap; the read refuses one with neither.
        COPY.capValueText(figures.fundedPercent, cap ?? COPY.uncappedLabel)
      : COPY.monthlyValueText(
          figures.fundedPercent,
          currencyFormatter.format(budget.monthlyAmount),
        );

  return (
    <tr
      ref={drag?.setRowRef}
      style={drag?.rowStyle}
      className={cn(
        "group border-b last:border-b-0 hover:bg-muted/30",
        drag?.isDragging === true && DRAGGING_ROW,
      )}
    >
      <td className="w-0 p-0 pl-1">{drag?.handle}</td>
      <td
        className={`hidden ${CELL} text-center font-mono text-sm text-muted-foreground @xl:table-cell`}
      >
        {rank}
      </td>
      <td className={`${CELL} font-medium`}>
        <span className="inline-flex items-center gap-2">
          <Wallet
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="sr-only">{COPY.screenReaderPrefix}</span>
          {budget.name}
        </span>
      </td>
      <td className={`${CELL} text-right font-mono text-sm`}>
        <div className="flex flex-col items-end gap-1">
          <span>{available}</span>
          {/* The part it carried over, which its carryover cap limits
              (#1156). */}
          {figures.carriedOverAmount > 0 && (
            <span className="whitespace-nowrap text-xs text-muted-foreground">
              {COPY.carriedOverLabel({ amount: carriedOver })}
            </span>
          )}
        </div>
      </td>
      <td className={CELL}>
        <div className="flex flex-col items-start gap-1" data-budget-left>
          {/* Spending ahead is taken out of next month's collection, in the
              goals' neutral grey, never a warning (#1037 UAT). */}
          <Bar
            value={figures.fundedPercent - figures.spentAheadPercent}
            owed={figures.spentAheadPercent}
            aria-valuetext={
              spentAhead
                ? COPY.spentAheadValueText(barText, spentAheadText)
                : barText
            }
            className="min-w-12 max-w-24"
          />
          {/* What next month will actually have: its collection less this
              month's spending ahead, which the tooltip explains (#1037 UAT). */}
          {spentAhead ? (
            <InfoTooltip
              label={COPY.spentAheadHint(collecting, spentAheadText)}
              className="whitespace-nowrap font-mono text-xs text-muted-foreground"
            >
              <span>{COPY.collectingLabel(nextMonth)}</span>
            </InfoTooltip>
          ) : (
            <span className="whitespace-nowrap font-mono text-xs text-muted-foreground">
              {COPY.collectingLabel(collecting)}
            </span>
          )}
        </div>
      </td>
      <td className={`${CELL} text-right font-mono text-sm`}>
        <div className="flex flex-col items-end gap-1">
          {budget.monthlyAmount !== undefined && (
            <span>
              {COPY.monthlyLabel(
                currencyFormatter.format(budget.monthlyAmount),
              )}
            </span>
          )}
          <span className="inline-flex items-center justify-end gap-1 text-xs text-muted-foreground">
            {budget.targetAmount !== undefined &&
              isTargetAboveCashCap(budget.targetAmount, cashCap) && (
                <GoalCashCapWarning cashCap={cashCap} />
              )}
            {cap === undefined ? COPY.uncappedLabel : COPY.capLabel(cap)}
          </span>
        </div>
      </td>
      {/* The goal rows' hover-only actions (#826, #959). A budget has no
          page yet, so touch screens keep the pencil beside the menu. */}
      <td
        className={cn(
          "sticky right-0 bg-card px-1 py-3 shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.2)]",
          HOVER_ROW_ACTIONS_CELL,
        )}
      >
        <div className={cn("flex items-center gap-1", HOVER_ROW_ACTIONS_PANEL)}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={COPY.editAriaLabel({ name: budget.name })}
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
            onDeleteMenuClick={() => {
              onDeleteDialogOpenChange(true);
            }}
          />
          <AlertDialogRoot
            open={deleteDialogOpen}
            onOpenChange={onDeleteDialogOpenChange}
          >
            <AlertDialogPortal>
              <AlertDialogBackdrop />
              <AlertDialogPopup>
                <AlertDialogTitle>{COPY.deleteConfirmTitle}</AlertDialogTitle>
                <AlertDialogDescription>
                  {removedOutright
                    ? COPY.deleteUnusedDescription
                    : COPY.deleteConfirmDescription}
                </AlertDialogDescription>
                <div className="mt-6 flex justify-end gap-3">
                  <AlertDialogClose>{COPY.deleteCancelButton}</AlertDialogClose>
                  <Button variant="destructive" onClick={onDeleteConfirm}>
                    {COPY.deleteConfirmButton}
                  </Button>
                </div>
              </AlertDialogPopup>
            </AlertDialogPortal>
          </AlertDialogRoot>
        </div>
      </td>
    </tr>
  );
}
