"use client";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { CASH_CAP_FIELD_COPY } from "@/components/ledgers/CashCapField/CashCapField.copy";

export interface CashCapFieldProps {
  id: string;
  /** The cap as typed; empty for none. */
  raw: string;
  error: string | undefined;
  disabled?: boolean;
  onRawChange: (raw: string) => void;
}

/** A ledger's optional cash cap, as New ledger and Edit ledger ask for it. */
export function CashCapField({
  id,
  raw,
  error,
  disabled = false,
  onRawChange,
}: CashCapFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  return (
    <div className="flex flex-col gap-1">
      <FieldLabel htmlFor={id} optional>
        {CASH_CAP_FIELD_COPY.label}
      </FieldLabel>
      <CurrencyInput
        id={id}
        nonNegative
        disabled={disabled}
        amount={amountFromText(raw)}
        onAmountChange={(next) => {
          onRawChange(textFromAmount(next));
        }}
        aria-invalid={error !== undefined}
        aria-describedby={error !== undefined ? `${hintId} ${errorId}` : hintId}
      />
      <p id={hintId} className="text-xs text-muted-foreground">
        {CASH_CAP_FIELD_COPY.hint}
      </p>
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
