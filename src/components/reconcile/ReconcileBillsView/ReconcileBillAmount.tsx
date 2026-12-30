"use client";

import { AMOUNT_TEXT_CLASS, CurrencyInput } from "@/components/currency-input";
import { InfoTooltip } from "@/components/info-tooltip";
import {
  AMOUNT_ASIDE_CLASS,
  AMOUNT_WIDTH_CLASS,
  SAVE_MARK_CLASS,
} from "@/components/reconcile/amount-row-columns";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { UncountedMark } from "@/components/reconcile/ReconcileBillsView/UncountedMark";
import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";
import { formatCurrency } from "@/lib/formatters";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import { cn } from "@/lib/utils";

export interface ReconcileBillAmountProps {
  amount: number | undefined;
  /** The due day, as shown. */
  day: string;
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
  onAmountChange,
  onLeave,
  onRetry,
  payment: { amount: storedAmount, estimated, id, isFixed, name, uncounted },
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
      <span className={cn(AMOUNT_ASIDE_CLASS, "flex-col items-center")}>
        {estimated && (
          <InfoTooltip
            className="text-xs text-muted-foreground"
            label={COPY.estimatedHint}
          >
            {COPY.estimatedMarker}
          </InfoTooltip>
        )}
        {uncounted !== undefined && <UncountedMark reason={uncounted} />}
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
