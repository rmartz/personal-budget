"use client";

import { useRef } from "react";

import { NoteSlot } from "@/components/note-slot/NoteSlot";
import {
  AMOUNT_ASIDE_CLASS,
  SAVE_MARK_CLASS,
} from "@/components/reconcile/amount-row-columns";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/formatters";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import { cn } from "@/lib/utils";

export interface ReconcileBillCostNoteProps {
  /** The due day, as shown. */
  day: string;
  /** Whether the user changed the amount, so it is no longer the estimate. */
  isEdited?: boolean;
  /** The estimate was what the payment cost. */
  onConfirm: () => void;
  payment: PlacedBillPayment;
}

/**
 * Asks what a paid payment cost while it is still at its Bill's estimate
 * (#1375), with a button that says the estimate was right. It only reminds: a
 * payment counts as paid either way. Its line ends under the amount on a wide
 * screen, and keeps its space once it has shown.
 */
export function ReconcileBillCostNote({
  day,
  isEdited = false,
  onConfirm,
  payment: { amount, estimated, id, isPaid, name },
}: ReconcileBillCostNoteProps) {
  const lineRef = useRef<HTMLDivElement>(null);
  const isShown = estimated && isPaid && !isEdited;
  const estimate = formatCurrency(amount);

  return (
    <NoteSlot>
      <div
        ref={lineRef}
        tabIndex={-1}
        className="flex items-center gap-3 text-xs outline-none"
      >
        <div className="flex flex-1 flex-wrap items-center justify-end gap-x-2">
          {/* Always here, so a screen reader hears the note when it shows. */}
          <span role="status">
            {isShown && (
              <>
                <span
                  id={`${id}-cost`}
                  aria-hidden
                  className="text-amber-700 dark:text-amber-400"
                >
                  {COPY.costNeeded}
                </span>
                {/* Several can show at once, so what is heard names the Bill. */}
                <span className="sr-only">
                  {COPY.costNeededStatus({ day, name })}
                </span>
              </>
            )}
          </span>
          {isShown && (
            <Button
              type="button"
              variant="link"
              size="xs"
              aria-label={COPY.costConfirmAriaLabel({
                amount: estimate,
                day,
                name,
              })}
              className="px-0"
              onClick={() => {
                // The button goes with the note, so focus stays on its line
                // rather than falling back to the page.
                lineRef.current?.focus();
                onConfirm();
              }}
            >
              {COPY.costConfirmButton({ amount: estimate })}
            </Button>
          )}
        </div>
        <span className={cn(AMOUNT_ASIDE_CLASS, "max-sm:hidden")} />
        <span className={cn(SAVE_MARK_CLASS, "max-sm:hidden")} />
      </div>
    </NoteSlot>
  );
}
