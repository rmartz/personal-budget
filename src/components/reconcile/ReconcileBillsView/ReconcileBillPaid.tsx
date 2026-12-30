"use client";

import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import { cn } from "@/lib/utils";

export interface ReconcileBillPaidProps {
  /** The due day, as shown. */
  day: string;
  /** On a phone, show the box alone: a dated line has no room for the word. */
  isCompact?: boolean;
  onPaidChange: (isPaid: boolean) => void;
  payment: PlacedBillPayment;
}

/** A payment's Paid checkbox (#1352). */
export function ReconcileBillPaid({
  day,
  isCompact = false,
  onPaidChange,
  payment: { id, isPaid, name },
}: ReconcileBillPaidProps) {
  return (
    <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs">
      <input
        type="checkbox"
        aria-label={COPY.paidAriaLabel({ day, name })}
        aria-describedby={`${id}-save`}
        checked={isPaid}
        className="size-4 cursor-pointer accent-primary"
        onChange={(e) => {
          onPaidChange(e.target.checked);
        }}
      />
      <span className={cn(isCompact && "max-sm:hidden")}>{COPY.paidLabel}</span>
    </label>
  );
}
