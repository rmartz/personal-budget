"use client";

import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";
import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";

export interface TargetFloatFieldProps {
  disabled?: boolean;
  error: string | undefined;
  id: string;
  onChange: (value: string) => void;
  value: string;
}

export function TargetFloatField({
  disabled = false,
  error,
  id,
  onChange,
  value,
}: TargetFloatFieldProps) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hintId, ...(error !== undefined ? [errorId] : [])].join(
    " ",
  );

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} optional>
        {TARGET_FLOAT_FIELD_COPY.label}
      </FieldLabel>
      {/* A blank reserve counts as $0, so it shows a greyed-out 0.00. */}
      <CurrencyInput
        id={id}
        nonNegative
        emptyIsZero
        amount={amountFromText(value)}
        disabled={disabled}
        onAmountChange={(next) => {
          onChange(textFromAmount(next));
        }}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy}
      />
      <p id={hintId} className="text-sm text-muted-foreground">
        {TARGET_FLOAT_FIELD_COPY.hint}
      </p>
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
