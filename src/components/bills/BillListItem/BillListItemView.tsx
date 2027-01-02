"use client";

import { Pencil, Receipt } from "lucide-react";
import { useMemo } from "react";

import { BillDeleteDialog } from "@/components/bills/BillDeleteDialog";
import { BillDueLine } from "@/components/bills/BillDueLine";
import { scheduleText } from "@/components/bills/BillListItem/bill-row-text";
import { BILL_LIST_ITEM_COPY as COPY } from "@/components/bills/BillListItem/BillListItem.copy";
import { EditBillDialog } from "@/components/bills/EditBillDialog";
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
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  type SwipeOpenRowProps,
} from "@/components/swipe-reveal/SwipeReveal";
import { SwipeRevealRow } from "@/components/swipe-reveal/SwipeRevealRow";
import { Button } from "@/components/ui/button";
import type { NewBillInput } from "@/lib/bills/bill-input";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { formatIsoMonthName, shiftIsoMonth } from "@/lib/dates";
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
 * A Bill's row on a Ledger's Bills tab (#1291, #1346): what it has set aside,
 * its next payment, and how often it repeats with what it collects a month
 * (`scheduleText`).
 * Amber only when its next payment would take the Ledger's cash below zero;
 * being behind its pace alone is neutral.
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
  // A 36-month projection: worked out again only when what it reads changes.
  const { projectedFromAmount } = facts;
  const nextAmount = facts.nextPayment.amount;
  const scheduleLine = useMemo(
    () => scheduleText(bill, { nextAmount, projectedFromAmount }, hintMonth),
    [bill, nextAmount, projectedFromAmount, hintMonth],
  );
  const dueLine = <BillDueLine facts={facts} />;
  // It never squeezes the other columns. Under the name it wraps to the width
  // the name and due date set. In its own column it is as wide as it needs up
  // to 9rem, which fits "Yearly, about $5 a month".
  const schedule = (
    <div className="w-0 min-w-full text-xs text-balance text-muted-foreground @3xl:ml-auto @3xl:w-max @3xl:max-w-36 @3xl:min-w-0">
      {scheduleLine}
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
          {/* Nothing collected ahead yet says nothing (the owner's UAT). */}
          {facts.collectingAmount > 0 && (
            <span className="text-xs text-muted-foreground">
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
        <div className={cn("flex items-center gap-1", GOALS_ACTIONS_PANEL)}>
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
          <EditBillDialog
            open={editDialogOpen}
            onOpenChange={onEditDialogOpenChange}
            bill={bill}
            facts={facts}
            accounts={accounts}
            cards={cards}
            onDelete={onDeleteConfirm}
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
