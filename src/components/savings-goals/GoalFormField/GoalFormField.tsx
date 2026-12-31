"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { DateInput } from "@/components/date-input/DateInput";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { Input } from "@/components/ui/input";

export interface GoalFormFieldProps extends Omit<
  ComponentPropsWithoutRef<typeof Input>,
  "id" | "onChange" | "value"
> {
  id: string;
  label: string;
  /** Mark the field "(optional)" after its label (#1084). */
  optional?: boolean;
  /**
   * An amount: shown in a `CurrencyInput`, with `value` as its number's text
   * ("" for none). The other input props apply only to a plain input, so a
   * stray `type` or `placeholder` can't override the currency input's own.
   */
  currency?: boolean;
  /** With `currency`: a blank amount reads as $0, shown as a greyed 0.00. */
  emptyIsZero?: boolean;
  value: string;
  /** Shown under the input, after any error, such as a warning about what was typed. */
  note?: ReactNode;
  error: string | undefined;
  onValueChange: (value: string) => void;
}

/**
 * A labelled input in a form, with its validation error and any note under
 * it, which hold their space once shown so the form doesn't shift (#1217).
 */
export function GoalFormField({
  id,
  label,
  optional = false,
  currency = false,
  emptyIsZero = false,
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
  // A date field shows its placeholder too, which the native one ignores.
  const PlainInput = inputProps.type === "date" ? DateInput : Input;
  const ariaDescribedBy = describedByIds === "" ? undefined : describedByIds;

  return (
    <div className="flex flex-col gap-1">
      <FieldLabel htmlFor={id} optional={optional}>
        {label}
      </FieldLabel>
      {currency ? (
        <CurrencyInput
          id={id}
          disabled={inputProps.disabled}
          nonNegative
          emptyIsZero={emptyIsZero}
          amount={amountFromText(value)}
          onAmountChange={(next) => {
            onValueChange(textFromAmount(next));
          }}
          aria-invalid={error !== undefined}
          aria-describedby={ariaDescribedBy}
        />
      ) : (
        <PlainInput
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
      <NoteSlot>
        {error !== undefined && (
          <p id={errorId} role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        {note}
      </NoteSlot>
    </div>
  );
}
