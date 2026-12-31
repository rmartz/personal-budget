"use client";

import { AMOUNT_TEXT_CLASS, CurrencyInput } from "@/components/currency-input";
import { InfoTooltip } from "@/components/info-tooltip";
import {
  AMOUNT_ASIDE_CLASS,
  AMOUNT_WIDTH_CLASS,
} from "@/components/reconcile/amount-row-columns";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";
import { formatCurrency } from "@/lib/formatters";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import { cn } from "@/lib/utils";

export interface ReconcileBillAmountProps {
  amount: number | undefined;
  /** The due day, as shown. */
  day: string;
  /** Whether the user changed it, so it is no longer the Bill's estimate. */
  isEdited?: boolean;
  onAmountChange: (amount: number | undefined) => void;
  onLeave: () => void;
  onRetry: () => void;
  payment: PlacedBillPayment;
  /** How the row's latest edit is saving: its amount's, or its Paid mark's. */
  save?: FieldSave;
}

/**
 * A payment's amount: an input for a varying Bill, else plain. It is muted
 * once it counts as paid, and a varying one can still be corrected.
 */
export function ReconcileBillAmount({
  amount,
  day,
  isEdited = false,
  onAmountChange,
  onLeave,
  onRetry,
  payment: { amount: storedAmount, estimated, id, isFixed, isPaid, name },
  save,
}: ReconcileBillAmountProps) {
  return (
    <>
      {isFixed ? (
        <span
          className={cn(
            AMOUNT_TEXT_CLASS,
            AMOUNT_WIDTH_CLASS,
            isPaid && "text-muted-foreground",
          )}
        >
          {formatCurrency(storedAmount)}
        </span>
      ) : (
        <CurrencyInput
          aria-label={COPY.amountAriaLabel({ day, name })}
          aria-describedby={`${id}-save ${id}-cost`}
          className={cn(
            AMOUNT_WIDTH_CLASS,
            "text-right",
            isPaid && "text-muted-foreground",
          )}
          nonNegative
          amount={amount}
          onAmountChange={onAmountChange}
          onBlur={onLeave}
        />
      )}
      <span className={AMOUNT_ASIDE_CLASS}>
        {/* Gone from the first edit, not once saved: Tab from the input would
            land on it just before the save took it away. */}
        {estimated && !isEdited && (
          <InfoTooltip
            className="text-xs text-muted-foreground"
            label={COPY.estimatedHint}
          >
            {COPY.estimatedMarker}
          </InfoTooltip>
        )}
      </span>
      <ReconcileFieldSaveView
        id={`${id}-save`}
        label={name}
        onRetry={onRetry}
        save={save}
      />
    </>
  );
}
