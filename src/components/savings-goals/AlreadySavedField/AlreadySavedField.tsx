"use client";

import { CurrencyInput } from "@/components/currency-input/CurrencyInput";
import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField.copy";
import { Label } from "@/components/ui/label";
import { currencyFormatter } from "@/lib/formatters";

export interface AlreadySavedFieldProps {
  id: string;
  amount: number | undefined;
  disabled?: boolean;
  error?: string;
  /** The ledger's free money the goal may start with, in dollars. */
  freeMoney: number;
  onAmountChange: (amount: number | undefined) => void;
}

/**
 * A goal's "Already saved" (#849): money the ledger already holds that no
 * goal holds, set aside for the goal when it is created. With no free money
 * there is nothing to set aside, so the input is disabled.
 */
export function AlreadySavedField({
  id,
  amount,
  disabled = false,
  error,
  freeMoney,
  onAmountChange,
}: AlreadySavedFieldProps) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const hasFree = freeMoney > 0;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{ALREADY_SAVED_FIELD_COPY.label}</Label>
      <CurrencyInput
        id={id}
        amount={amount}
        onAmountChange={onAmountChange}
        nonNegative
        disabled={disabled || !hasFree}
        aria-invalid={error !== undefined}
        aria-describedby={error === undefined ? hintId : `${errorId} ${hintId}`}
      />
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p id={hintId} className="text-xs text-muted-foreground">
        {hasFree
          ? ALREADY_SAVED_FIELD_COPY.freeHint(
              currencyFormatter.format(freeMoney),
            )
          : ALREADY_SAVED_FIELD_COPY.noneFree}
      </p>
    </div>
  );
}
