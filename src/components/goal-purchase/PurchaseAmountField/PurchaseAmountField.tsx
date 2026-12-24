"use client";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { GOAL_PURCHASE_FORM_COPY } from "@/components/goal-purchase/copy";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { SpendOutcomeNote } from "@/components/spend-outcome/SpendOutcomeNote";
import { Label } from "@/components/ui/label";
import type { CalendarDay } from "@/lib/calendar-day";
import {
  type SpendLedger,
  spendNeedsNote,
  spendOutcome,
} from "@/lib/ledgers/spend-outcome";

export interface PurchaseAmountFieldProps {
  /** The day the purchase is made. */
  date: CalendarDay;
  /** The ledger it is spent from; undefined while it isn't read whole. */
  ledger: SpendLedger | undefined;
  error?: string;
  onChange: (value: string) => void;
  value: string;
}

/**
 * The purchase amount, with its validation error, or what it does past the
 * ledger's cash, below it (#1217): the same note as a New Expense's.
 */
export function PurchaseAmountField({
  date,
  ledger,
  error,
  onChange,
  value,
}: PurchaseAmountFieldProps) {
  const outcome = spendOutcome({ amount: parseFloat(value), date, ledger });
  const showsNote = error === undefined && spendNeedsNote(outcome);
  const describedBy =
    error !== undefined
      ? "purchase-amount-error"
      : showsNote
        ? "purchase-amount-warning"
        : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="purchase-amount">
        {GOAL_PURCHASE_FORM_COPY.amountLabel}
      </Label>
      <CurrencyInput
        id="purchase-amount"
        nonNegative
        amount={amountFromText(value)}
        onAmountChange={(next) => {
          onChange(textFromAmount(next));
        }}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy}
      />
      <NoteSlot>
        {error !== undefined && (
          <p
            id="purchase-amount-error"
            role="alert"
            className="text-xs text-destructive"
          >
            {error}
          </p>
        )}
        {showsNote && (
          <SpendOutcomeNote id="purchase-amount-warning" outcome={outcome} />
        )}
      </NoteSlot>
    </div>
  );
}
