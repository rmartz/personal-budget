"use client";

import { AMOUNT_TEXT_CLASS, CurrencyInput } from "@/components/currency-input";
import { InfoTooltip } from "@/components/info-tooltip";
import {
  AMOUNT_ASIDE_CLASS,
  AMOUNT_WIDTH_CLASS,
  SAVE_MARK_CLASS,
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
  save?: FieldSave;
}

/** A payment's amount: an input for a varying Bill, else plain. */
export function ReconcileBillAmount({
  amount,
  day,
  isEdited = false,
  onAmountChange,
  onLeave,
  onRetry,
  payment: { amount: storedAmount, estimated, id, isFixed, name },
  save,
}: ReconcileBillAmountProps) {
  return (
    <>
      {isFixed ? (
        <span className={cn(AMOUNT_TEXT_CLASS, AMOUNT_WIDTH_CLASS)}>
          {formatCurrency(storedAmount)}
        </span>
      ) : (
        <CurrencyInput
          aria-label={COPY.amountAriaLabel({ day, name })}
          aria-describedby={`${id}-save`}
          className={cn(AMOUNT_WIDTH_CLASS, "text-right")}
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
      {isFixed ? (
        <span aria-hidden="true" className={SAVE_MARK_CLASS} />
      ) : (
        <ReconcileFieldSaveView
          id={`${id}-save`}
          label={name}
          onRetry={onRetry}
          save={save}
        />
      )}
    </>
  );
}
