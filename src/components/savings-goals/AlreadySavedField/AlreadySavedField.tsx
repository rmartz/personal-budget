"use client";

import { TriangleAlert } from "lucide-react";

import { CurrencyInput } from "@/components/currency-input/CurrencyInput";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { ALREADY_SAVED_FIELD_COPY } from "@/components/savings-goals/AlreadySavedField/AlreadySavedField.copy";
import { currencyFormatter } from "@/lib/formatters";

export interface AlreadySavedFieldProps {
  id: string;
  amount: number | undefined;
  disabled?: boolean;
  error?: string;
  /** The ledger's free money, in dollars. */
  freeMoney: number;
  onAmountChange: (amount: number | undefined) => void;
}

/**
 * A goal's "Already saved" (#849): money the ledger already holds, set
 * aside for the goal when it is created. An amount above the free money is
 * allowed, and takes the ledger's free cash below zero: a warning under the
 * field says so, styled like `TargetCashCapWarning`, and never blocks saving.
 * Like that one it stays in the page as a live region.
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
  const warningId = `${id}-warning`;
  const free = currencyFormatter.format(Math.max(0, freeMoney));
  const noneFree = freeMoney <= 0;
  const overFree = amount !== undefined && amount > Math.max(0, freeMoney);
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} optional>
        {ALREADY_SAVED_FIELD_COPY.label}
      </FieldLabel>
      <CurrencyInput
        emptyIsZero
        id={id}
        amount={amount}
        onAmountChange={onAmountChange}
        nonNegative
        disabled={disabled}
        aria-invalid={error !== undefined}
        aria-describedby={[
          error === undefined ? undefined : errorId,
          warningId,
          hintId,
        ]
          .filter((describer) => describer !== undefined)
          .join(" ")}
      />
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p
        id={warningId}
        role="status"
        className="flex items-start gap-1.5 text-xs text-amber-700 empty:-mt-1.5 dark:text-amber-400"
      >
        {overFree && (
          <>
            <TriangleAlert
              aria-hidden="true"
              className="mt-px size-3.5 shrink-0"
            />
            <span>
              {noneFree
                ? ALREADY_SAVED_FIELD_COPY.overFreeWarningNone
                : ALREADY_SAVED_FIELD_COPY.overFreeWarning(free)}
            </span>
          </>
        )}
      </p>
      <p id={hintId} className="text-xs text-muted-foreground">
        {noneFree
          ? ALREADY_SAVED_FIELD_COPY.freeHintNone
          : ALREADY_SAVED_FIELD_COPY.freeHint(free)}
      </p>
    </div>
  );
}
