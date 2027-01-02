"use client";

import { Pencil, Trash2 } from "lucide-react";

import { BILL_DETAIL_VIEW_COPY as COPY } from "@/components/bills/BillDetailView/BillDetailView.copy";
import { InfoTooltip } from "@/components/info-tooltip";
import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import {
  EMPTY_ON_TOUCH_SCREENS_PANEL,
  HOVER_ROW_ACTIONS_PANEL,
} from "@/components/row-actions/hover-row-actions";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  type SwipeOpenRowProps,
  SwipeReveal,
} from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import type { BillPaymentRecord } from "@/lib/bills/bill-entry";
import { formatCalendarDay } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface BillPaymentRowProps {
  /** Absent until its Ledger, which the edit is checked against, is read. */
  onEdit?: () => void;
  onSkip: () => void;
  payment: BillPaymentRecord;
  swipe: SwipeOpenRowProps;
}

/**
 * One of a Bill's payments, with the Edit and Skip its Ledger's history has
 * for it: on hover, or by a left swipe on a touch screen.
 */
export function BillPaymentRow({
  onEdit,
  onSkip,
  payment,
  swipe,
}: BillPaymentRowProps) {
  const { amount, date, estimated, isPosted } = payment;
  const day = formatCalendarDay(date);
  return (
    <li className="alternating-row hoverable-row">
      <SwipeReveal
        actions={editDeleteActions({
          deleteLabel: LEDGER_TRANSACTION_LIST_COPY.skipBillPaymentButton,
          onDelete: onSkip,
          onEdit,
        })}
        {...swipe}
      >
        {/* Where the pointer hovers, the row's end is left for the buttons, so
            they never cover the amount they change. */}
        <div className="group relative flex items-center gap-3 px-4 py-2.5 [@media(hover:hover)]:pr-24">
          <span className="min-w-0 flex-1">{day}</span>
          {!isPosted && (
            <span className="text-xs text-muted-foreground">
              {COPY.scheduledMarker}
            </span>
          )}
          {estimated && (
            <InfoTooltip
              className="text-xs text-muted-foreground"
              label={COPY.estimatedHint}
            >
              {COPY.estimatedMarker}
            </InfoTooltip>
          )}
          <span>{formatCurrency(amount)}</span>
          <div
            className={cn(
              "z-10 flex items-center gap-1",
              HOVER_ROW_ACTIONS_PANEL,
              EMPTY_ON_TOUCH_SCREENS_PANEL,
            )}
          >
            {onEdit !== undefined && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className={HIDDEN_ON_TOUCH_SCREENS}
                aria-label={COPY.editPaymentAriaLabel({ day })}
                onClick={onEdit}
              >
                <Pencil aria-hidden="true" className="size-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={HIDDEN_ON_TOUCH_SCREENS}
              aria-label={LEDGER_TRANSACTION_LIST_COPY.skipAriaLabel({
                description: day,
              })}
              onClick={onSkip}
            >
              <Trash2 aria-hidden="true" className="size-4 text-destructive" />
            </Button>
          </div>
        </div>
      </SwipeReveal>
    </li>
  );
}
