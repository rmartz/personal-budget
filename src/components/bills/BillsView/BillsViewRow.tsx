"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";

import { BILL_DUE_LINE_COPY } from "@/components/bills/BillDueLine/BillDueLine.copy";
import { BILLS_VIEW_COPY as COPY } from "@/components/bills/BillsView/BillsView.copy";
import { InfoTooltip } from "@/components/info-tooltip/InfoTooltip";
import { HOVER_ROW_ACTIONS_PANEL } from "@/components/row-actions/hover-row-actions";
import { RowChevron } from "@/components/row-chevron/RowChevron";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  type SwipeOpenRowProps,
  SwipeReveal,
} from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import type { BillEntry } from "@/lib/bills/bill-entry";
import { formatCalendarDayNoYear } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface BillsViewRowProps {
  entry: BillEntry;
  onDelete: () => void;
  onEdit: () => void;
  swipe: SwipeOpenRowProps;
}

/**
 * A Bill in the Bills list: its name, Ledger, next due date and amount, on one
 * line where there is room and two on a phone. Everything else is on its own
 * page. Its name link stretches over the row, so a tap anywhere opens it. Edit
 * and Delete show on hover, or by a left swipe on a touch screen.
 */
export function BillsViewRow({
  entry,
  onDelete,
  onEdit,
  swipe,
}: BillsViewRowProps) {
  const { bill, facts, ledgerName } = entry;
  const { id, name } = bill;
  const { amount, dueOn, estimated } = facts.nextPayment;
  const day = formatCalendarDayNoYear(dueOn);
  const due = facts.overdraws ? (
    // Above the row's stretched link, so its warning can be opened.
    <span className="relative z-10">
      <InfoTooltip
        variant="warning"
        label={BILL_DUE_LINE_COPY.overdrawsWarning}
      >
        <span className="text-amber-700 dark:text-amber-400">{day}</span>
      </InfoTooltip>
    </span>
  ) : (
    <span>{day}</span>
  );
  return (
    <li>
      <SwipeReveal actions={editDeleteActions({ onDelete, onEdit })} {...swipe}>
        <div className="group relative flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted/30">
          <div className="min-w-0 flex-1">
            <Link
              href={`/bills/${id}`}
              className="font-medium wrap-anywhere after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {name}
            </Link>
            <div className="flex gap-1 text-xs text-muted-foreground sm:hidden">
              {due}
              <span className="min-w-0 truncate">· {ledgerName}</span>
            </div>
          </div>
          <span className="hidden w-36 truncate text-muted-foreground sm:block">
            {ledgerName}
          </span>
          <span className="hidden w-20 text-muted-foreground sm:block">
            {due}
          </span>
          <span className="w-28 shrink-0 text-right whitespace-nowrap tabular-nums">
            {estimated && (
              <span className="mr-1 text-xs text-muted-foreground">
                {COPY.estimatedMarker}
              </span>
            )}
            {formatCurrency(amount)}
          </span>
          <RowChevron />
          <div
            className={cn(
              "z-10 flex items-center gap-1",
              HOVER_ROW_ACTIONS_PANEL,
              HIDDEN_ON_TOUCH_SCREENS,
            )}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={COPY.editAriaLabel({ name })}
              onClick={onEdit}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={COPY.deleteAriaLabel({ name })}
              onClick={onDelete}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      </SwipeReveal>
    </li>
  );
}
