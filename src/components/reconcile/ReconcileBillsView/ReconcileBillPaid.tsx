"use client";

import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";

export interface ReconcileBillPaidProps {
  /** The due day, as shown. */
  day: string;
  onPaidChange: (isPaid: boolean) => void;
  payment: PlacedBillPayment;
}

/** A payment's Paid checkbox (#1352). */
export function ReconcileBillPaid({
  day,
  onPaidChange,
  payment: { id, isPaid, name },
}: ReconcileBillPaidProps) {
  return (
    <label className="flex shrink-0 cursor-pointer items-center gap-1.5 py-1 text-xs">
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
      {COPY.paidLabel}
    </label>
  );
}
