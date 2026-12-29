"use client";

import Link from "next/link";

import { BillSummary } from "@/components/bills/BillSummary";
import { BILLS_VIEW_COPY as COPY } from "@/components/bills/BillsView/BillsView.copy";
import { RowChevron } from "@/components/row-chevron/RowChevron";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  type SwipeOpenRowProps,
  SwipeReveal,
} from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import type { BillEntry } from "@/lib/bills/bill-entry";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface BillsViewRowProps {
  accounts: ReconciliationAccount[] | undefined;
  cards: CreditCard[] | undefined;
  entry: BillEntry;
  onDelete: () => void;
  onEdit: () => void;
  swipe: SwipeOpenRowProps;
}

/**
 * A Bill in the Bills list. Its name link stretches over the row, so a tap
 * anywhere opens it, and the chevron shows that it does. On touch screens a
 * left swipe reveals Edit and Delete in place of their buttons.
 */
export function BillsViewRow({
  accounts,
  cards,
  entry,
  onDelete,
  onEdit,
  swipe,
}: BillsViewRowProps) {
  const { id, name } = entry.bill;
  return (
    <li>
      <SwipeReveal actions={editDeleteActions({ onDelete, onEdit })} {...swipe}>
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm hover:bg-muted/50">
          <div className="flex min-w-0 flex-col gap-0.5">
            <Link
              href={`/bills/${id}`}
              className="font-medium wrap-anywhere after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {name}
            </Link>
            <BillSummary accounts={accounts} cards={cards} entry={entry} />
          </div>
          {/* Above the name link, which stretches over the whole row. Touch
              screens swipe instead, and keep the buttons only for the keyboard
              and screen readers. */}
          <div className="relative z-10 ml-auto flex shrink-0 gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={HIDDEN_ON_TOUCH_SCREENS}
              aria-label={COPY.editAriaLabel({ name })}
              onClick={onEdit}
            >
              {COPY.editButton}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={HIDDEN_ON_TOUCH_SCREENS}
              aria-label={COPY.deleteAriaLabel({ name })}
              onClick={onDelete}
            >
              {COPY.deleteButton}
            </Button>
          </div>
          <RowChevron />
        </div>
      </SwipeReveal>
    </li>
  );
}
