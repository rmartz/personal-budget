"use client";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { GOAL_PURCHASE_FORM_COPY } from "@/components/goal-purchase/copy";
import { GoalPurchaseWarning } from "@/components/goal-purchase/GoalPurchaseWarning";
import { Label } from "@/components/ui/label";

export interface PurchaseAmountFieldProps {
  /** The ledger's cash, never below zero; a larger amount gets a warning. */
  availableCash: number;
  error?: string;
  onChange: (value: string) => void;
  value: string;
}

/** The purchase amount, with its validation error or cash warning below it. */
export function PurchaseAmountField({
  availableCash,
  error,
  onChange,
  value,
}: PurchaseAmountFieldProps) {
  const exceedsCash = error === undefined && parseFloat(value) > availableCash;
  const describedBy =
    error !== undefined
      ? "purchase-amount-error"
      : exceedsCash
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
      {error !== undefined && (
        <p
          id="purchase-amount-error"
          role="alert"
          className="text-xs text-destructive"
        >
          {error}
        </p>
      )}
      {exceedsCash && (
        <GoalPurchaseWarning
          id="purchase-amount-warning"
          ledgerCashBalance={availableCash}
        />
      )}
    </div>
  );
}
