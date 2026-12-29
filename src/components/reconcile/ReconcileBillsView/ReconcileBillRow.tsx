"use client";

import Link from "next/link";
import { useId } from "react";

import { AMOUNT_TEXT_CLASS, CurrencyInput } from "@/components/currency-input";
import { InfoTooltip } from "@/components/info-tooltip";
import {
  AMOUNT_ASIDE_CLASS,
  AMOUNT_WIDTH_CLASS,
  SAVE_MARK_CLASS,
} from "@/components/reconcile/amount-row-columns";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { ReconcileFieldSaveView } from "@/components/reconcile/ReconcileFieldSaveView";
import { Label } from "@/components/ui/label";
import { formatCalendarDayNoYear } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import { cn } from "@/lib/utils";

export interface ReconcileBillRowProps {
  /** What its input shows; undefined when blank. */
  amount: number | undefined;
  onAmountChange: (amount: number | undefined) => void;
  onSave: () => void;
  payment: LedgerBillPayment;
  save?: FieldSave;
}

/**
 * One counted Bill payment: its date, Ledger and amount. A varying Bill's
 * amount can be entered here, which edits the payment in its Ledger. Its input
 * is locked while that saves: read-only rather than disabled, so it keeps
 * keyboard focus. A Bill that is the same every time shows its amount, with a
 * link to the Bill.
 */
export function ReconcileBillRow({
  amount,
  onAmountChange,
  onSave,
  payment,
  save,
}: ReconcileBillRowProps) {
  const inputId = useId();
  const isSaving = save?.state === "saving";
  const { billId, date, estimated, isBillDeleted, isFixed, ledgerName, name } =
    payment;
  const day = formatCalendarDayNoYear(date);
  const detail = (
    <p className="text-xs text-muted-foreground wrap-anywhere">
      {COPY.paymentDetail({ day, ledger: ledgerName })}
    </p>
  );
  return isFixed ? (
    <li className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium break-words">{name}</p>
        {detail}
      </div>
      {/* Lined up with the text in the inputs above and below it. */}
      <span className={cn(AMOUNT_TEXT_CLASS, AMOUNT_WIDTH_CLASS)}>
        {formatCurrency(payment.amount)}
      </span>
      <span className={AMOUNT_ASIDE_CLASS}>
        {!isBillDeleted && (
          <Link
            href={`/bills/${billId}`}
            aria-label={COPY.viewAriaLabel({ name })}
            className="text-sm font-medium text-primary hover:underline"
          >
            {COPY.viewLink}
          </Link>
        )}
      </span>
      {/* Holds the save mark's place, which a fixed amount never has. */}
      <span aria-hidden="true" className={SAVE_MARK_CLASS} />
    </li>
  ) : (
    <li className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <Label htmlFor={inputId} className="block text-sm break-words">
          {name}
        </Label>
        {detail}
      </div>
      <CurrencyInput
        id={inputId}
        aria-label={COPY.amountAriaLabel({ day, name })}
        aria-describedby={`${inputId}-save`}
        className={cn(
          AMOUNT_WIDTH_CLASS,
          "text-right",
          isSaving && "opacity-50",
        )}
        nonNegative
        readOnly={isSaving}
        amount={amount}
        onAmountChange={onAmountChange}
        onBlur={onSave}
      />
      <span className={AMOUNT_ASIDE_CLASS}>
        {estimated && (
          <InfoTooltip
            className="text-xs text-muted-foreground"
            label={COPY.estimatedHint}
          >
            {COPY.estimatedMarker}
          </InfoTooltip>
        )}
      </span>
      <ReconcileFieldSaveView
        id={`${inputId}-save`}
        label={name}
        onRetry={onSave}
        save={save}
      />
    </li>
  );
}
