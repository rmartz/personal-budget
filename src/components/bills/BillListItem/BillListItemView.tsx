"use client";

import { Pencil, Receipt } from "lucide-react";
import { useMemo } from "react";

import { BillDialog } from "@/components/bills/BillDialog";
import {
  dueText,
  monthlyText,
  repeatText,
} from "@/components/bills/BillListItem/bill-row-text";
import { BillDeleteDialog } from "@/components/bills/BillListItem/BillDeleteDialog";
import { BILL_LIST_ITEM_COPY as COPY } from "@/components/bills/BillListItem/BillListItem.copy";
import { InfoTooltip } from "@/components/info-tooltip/InfoTooltip";
import {
  HOVER_ROW_ACTIONS_CELL,
  HOVER_ROW_ACTIONS_PANEL,
} from "@/components/row-actions/hover-row-actions";
import {
  GOALS_ACTIONS_CELL,
  GOALS_CELL,
  GOALS_NARROW_ONLY,
  GOALS_WIDE_ONLY_CELL,
} from "@/components/savings-goals/goals-table";
import {
  DRAGGING_ROW,
  type RowDrag,
} from "@/components/savings-goals/row-drag";
import { SavingsGoalActionsMenu } from "@/components/savings-goals/SavingsGoalActionsMenu";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  type SwipeOpenRowProps,
} from "@/components/swipe-reveal/SwipeReveal";
import { SwipeRevealRow } from "@/components/swipe-reveal/SwipeRevealRow";
import { Button } from "@/components/ui/button";
import { billInputFrom, type NewBillInput } from "@/lib/bills/bill-input";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { projectedFromAfterEdit } from "@/lib/bills/edit-projection";
import {
  formatIsoMonthName,
  shiftIsoMonth,
  todayCalendarDay,
} from "@/lib/dates";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface BillListItemViewProps {
  bill: FundedBudget;
  /** What its row shows beyond a Budget's (`billRowFacts`). */
  facts: BillRowFacts;
  /** The month its monthly hint starts from, as `YYYY-MM` (`hintMonth`). */
  hintMonth: string;
  /** Its place among the ledger's budgets, 1 the first (#1064). */
  rank: number;
  drag?: RowDrag;
  /** Whether a swipe has revealed its actions, kept by its list. */
  swipe: SwipeOpenRowProps;
  /** For the edit dialog's "Paid from"; undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
  cards: CreditCard[] | undefined;
  deleteDialogOpen: boolean;
  editDialogOpen: boolean;
  onDeleteDialogOpenChange: (open: boolean) => void;
  onEditDialogOpenChange: (open: boolean) => void;
  onDeleteConfirm: () => void;
  onEdit: (id: string, input: NewBillInput) => Promise<void>;
}

/**
 * A Bill's row in a Ledger's Budgets & Goals (#1291, design section 6),
 * among the Budgets: what it has set aside, its next payment and how often
 * it repeats, with what it collects a month. Amber only when its next
 * payment would take the Ledger's cash below zero; being behind its pace
 * alone is neutral.
 */
export function BillListItemView({
  bill,
  facts,
  hintMonth,
  rank,
  drag,
  swipe,
  accounts,
  cards,
  deleteDialogOpen,
  editDialogOpen,
  onDeleteDialogOpenChange,
  onEditDialogOpenChange,
  onDeleteConfirm,
  onEdit,
}: BillListItemViewProps) {
  const due = dueText(facts.nextPayment);
  const repeat = repeatText(bill);
  // A 36-month projection: worked out again only when what it reads changes.
  const monthly = useMemo(
    () => monthlyText(bill, facts.projectedFromAmount, hintMonth),
    [bill, facts.projectedFromAmount, hintMonth],
  );
  const dueLine = facts.overdraws ? (
    // A trigger is a button, which centres its text when it wraps.
    <InfoTooltip
      variant="warning"
      label={COPY.overdrawsWarning}
      className="text-left"
    >
      <span className="text-amber-700 dark:text-amber-400">{due}</span>
    </InfoTooltip>
  ) : (
    <span>{due}</span>
  );
  const schedule = (
    <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
      {repeat !== undefined && <span>{repeat}</span>}
      {monthly !== undefined && <span>{monthly}</span>}
    </div>
  );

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
          <Receipt
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="sr-only">{COPY.screenReaderPrefix}</span>
          {bill.name}
        </span>
        <div
          className={cn(
            GOALS_NARROW_ONLY,
            "flex-col items-start gap-1 text-sm font-normal",
          )}
          data-bill-narrow-details
        >
          {dueLine}
          {schedule}
        </div>
      </td>
      <td className={cn(GOALS_CELL, "text-right text-sm")}>
        <div className="flex flex-col items-end gap-1">
          <span>{formatCurrency(facts.heldAmount)}</span>
          <span className="text-xs text-muted-foreground">
            {COPY.setAsideLabel}
          </span>
          {/* Nothing collected ahead yet says nothing (the owner's UAT). */}
          {facts.collectingAmount > 0 && (
            <span className="text-xs whitespace-nowrap text-muted-foreground">
              {COPY.collectingLabel({
                amount: formatCurrency(facts.collectingAmount),
                month: formatIsoMonthName(shiftIsoMonth(hintMonth, 1)),
              })}
            </span>
          )}
        </div>
      </td>
      <td className={cn(GOALS_WIDE_ONLY_CELL, "text-sm")}>{dueLine}</td>
      <td className={cn(GOALS_WIDE_ONLY_CELL, "text-right")}>{schedule}</td>
      <td
        className={cn(
          GOALS_ACTIONS_CELL,
          "px-1 py-3 pointer-coarse:px-0",
          HOVER_ROW_ACTIONS_CELL,
        )}
        data-goals-actions-cell
      >
        <div className={cn("flex items-center gap-1", HOVER_ROW_ACTIONS_PANEL)}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={COPY.editAriaLabel({ name: bill.name })}
            className={HIDDEN_ON_TOUCH_SCREENS}
            onClick={() => {
              onEditDialogOpenChange(true);
            }}
          >
            <Pencil className="size-4" />
          </Button>
          <BillDialog
            open={editDialogOpen}
            onOpenChange={onEditDialogOpenChange}
            bill={billInputFrom(bill)}
            projectedFrom={(edit) =>
              projectedFromAfterEdit(
                bill,
                facts.projectedFromAmount,
                edit,
                todayCalendarDay(),
              )
            }
            editedUpcomingCount={facts.editedUpcomingCount}
            accounts={accounts}
            cards={cards}
            onSubmit={(input) => onEdit(bill.id, input)}
          />
          <SavingsGoalActionsMenu
            triggerClassName={HIDDEN_ON_TOUCH_SCREENS}
            onDeleteMenuClick={() => {
              onDeleteDialogOpenChange(true);
            }}
          />
          <BillDeleteDialog
            open={deleteDialogOpen}
            onConfirm={onDeleteConfirm}
            onOpenChange={onDeleteDialogOpenChange}
          />
        </div>
      </td>
    </SwipeRevealRow>
  );
}
