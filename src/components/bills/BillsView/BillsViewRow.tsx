"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";

import { BILL_DUE_LINE_COPY } from "@/components/bills/BillDueLine/BillDueLine.copy";
import { BILLS_VIEW_COPY as COPY } from "@/components/bills/BillsView/BillsView.copy";
import { costText } from "@/components/bills/funding-text";
import { paidFromText } from "@/components/bills/paid-from-text";
import { repeatText } from "@/components/bills/repeat-text";
import { InfoTooltip } from "@/components/info-tooltip/InfoTooltip";
import {
  EMPTY_ON_TOUCH_SCREENS_PANEL,
  HOVER_ROW_ACTIONS_PANEL,
} from "@/components/row-actions/hover-row-actions";
import { RowChevron } from "@/components/row-chevron/RowChevron";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  type SwipeOpenRowProps,
  SwipeReveal,
} from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import type { BillEntry } from "@/lib/bills/bill-entry";
import { type CalendarDay, formatCalendarDayNear } from "@/lib/dates";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface BillsViewRowProps {
  /** Undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
  /** Undefined until they load. */
  cards: CreditCard[] | undefined;
  entry: BillEntry;
  onDelete: () => void;
  onEdit: () => void;
  swipe: SwipeOpenRowProps;
  today: CalendarDay;
}

/**
 * A Bill in the Bills list: its name, next due date and amount, then its
 * Ledger, how often it repeats, what pays it and what it costs a month. That
 * is two lines, or three on a phone, where the due date and monthly cost sit
 * under the amount. Everything else is on its own page. Its name link
 * stretches over the row, so a tap anywhere opens it. Edit and Delete show on
 * hover, or by a left swipe on a touch screen.
 */
export function BillsViewRow({
  accounts,
  cards,
  entry,
  onDelete,
  onEdit,
  swipe,
  today,
}: BillsViewRowProps) {
  const { bill, facts, ledgerName } = entry;
  const { id, name } = bill;
  const { amount, dueOn, estimated } = facts.nextPayment;
  const dueText = COPY.due({ day: formatCalendarDayNear(dueOn, today) });
  // Until both load, a named account would read as the Primary.
  const paidFrom =
    accounts === undefined || cards === undefined
      ? undefined
      : paidFromText(bill, accounts, cards);
  const cost = costText(bill, facts);
  const due = facts.overdraws ? (
    // Above the row's stretched link, so its warning can be opened.
    <span className="relative z-10">
      <InfoTooltip
        variant="warning"
        label={BILL_DUE_LINE_COPY.overdrawsWarning}
      >
        <span className="text-amber-700 dark:text-amber-400">{dueText}</span>
      </InfoTooltip>
    </span>
  ) : (
    <span>{dueText}</span>
  );
  return (
    <li className="alternating-row hoverable-row">
      <SwipeReveal actions={editDeleteActions({ onDelete, onEdit })} {...swipe}>
        <div className="group relative flex items-center gap-3 px-4 py-2 text-sm">
          <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto_auto] gap-x-1.5 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_7.5rem_8rem] sm:gap-x-3">
            <div className="truncate">
              <Link
                href={`/bills/${id}`}
                className="font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
              >
                {name}
              </Link>
            </div>
            <span className="col-start-3 row-start-2 text-right text-xs/5 whitespace-nowrap text-muted-foreground sm:col-start-2 sm:row-start-1 sm:text-left sm:text-sm">
              {due}
            </span>
            <span className="col-span-2 col-start-2 row-start-1 text-right whitespace-nowrap sm:col-span-1 sm:col-start-3">
              {estimated && (
                <span className="mr-1 text-xs text-muted-foreground">
                  {COPY.estimatedMarker}
                </span>
              )}
              {formatCurrency(amount)}
            </span>
            <span
              className={cn(
                "col-span-2 col-start-1 row-start-2 truncate text-xs/5 text-muted-foreground",
                cost === undefined && "sm:col-span-full",
              )}
            >
              {COPY.ledgerAndRepeat({
                name: ledgerName,
                repeat: repeatText(bill),
              })}
              {paidFrom !== undefined && (
                <span className="hidden sm:inline"> · {paidFrom}</span>
              )}
            </span>
            {/* A phone has no room for it beside the due date. It keeps its
                line until it loads, so the rows below don't move. */}
            <span
              className={cn(
                "col-start-1 row-start-3 min-h-4 truncate text-xs text-muted-foreground sm:hidden",
                cost === undefined && "col-span-full",
              )}
            >
              {paidFrom}
            </span>
            {cost !== undefined && (
              <span className="col-span-2 col-start-2 row-start-3 text-right text-xs whitespace-nowrap text-muted-foreground sm:col-span-1 sm:col-start-3 sm:row-start-2 sm:leading-5">
                {cost}
              </span>
            )}
          </div>
          <RowChevron />
          <div
            className={cn(
              "z-10 flex items-center gap-1",
              HOVER_ROW_ACTIONS_PANEL,
              EMPTY_ON_TOUCH_SCREENS_PANEL,
            )}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={HIDDEN_ON_TOUCH_SCREENS}
              aria-label={COPY.editAriaLabel({ name })}
              onClick={onEdit}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={HIDDEN_ON_TOUCH_SCREENS}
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
