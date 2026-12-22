"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface GoalFormFieldProps extends Omit<
  ComponentPropsWithoutRef<typeof Input>,
  "id" | "onChange" | "value"
> {
  id: string;
  label: string;
  /**
   * An amount: shown in a `CurrencyInput`, with `value` as its number's text
   * ("" for none). The other input props apply only to a plain input, so a
   * stray `type` or `placeholder` can't override the currency input's own.
   */
  currency?: boolean;
  value: string;
  /** Shown under the input, after any error, such as a warning about what was typed. */
  note?: ReactNode;
  error: string | undefined;
  onValueChange: (value: string) => void;
}

/** A labelled input in a goal form, with its validation error and any note under it. */
export function GoalFormField({
  id,
  label,
  currency = false,
  value,
  note,
  error,
  onValueChange,
  "aria-describedby": describedBy,
  ...inputProps
}: GoalFormFieldProps) {
  const errorId = `${id}-error`;
  const describedByIds = [
    error !== undefined ? errorId : undefined,
    describedBy,
  ]
    .filter((describer) => describer !== undefined)
    .join(" ");
  const ariaDescribedBy = describedByIds === "" ? undefined : describedByIds;

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      {currency ? (
        <CurrencyInput
          id={id}
          disabled={inputProps.disabled}
          nonNegative
          amount={amountFromText(value)}
          onAmountChange={(next) => {
            onValueChange(textFromAmount(next));
          }}
          aria-invalid={error !== undefined}
          aria-describedby={ariaDescribedBy}
        />
      ) : (
        <Input
          {...inputProps}
          id={id}
          value={value}
          onChange={(e) => {
            onValueChange(e.target.value);
          }}
          aria-invalid={error !== undefined}
          aria-describedby={ariaDescribedBy}
        />
      )}
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {note}
    </div>
  );
}
