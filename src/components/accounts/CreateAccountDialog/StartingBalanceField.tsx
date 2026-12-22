"use client";

import { CREATE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/copy";
import { CurrencyInput } from "@/components/currency-input";
import { FieldLabel } from "@/components/field-label/FieldLabel";

export interface StartingBalanceFieldProps {
  amount: number | undefined;
  disabled?: boolean;
  id: string;
  onAmountChange: (amount: number | undefined) => void;
}

/** What the account holds now. It can be negative, as on /reconcile. */
export function StartingBalanceField({
  amount,
  disabled = false,
  id,
  onAmountChange,
}: StartingBalanceFieldProps) {
  const hintId = `${id}-hint`;
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} optional>
        {CREATE_ACCOUNT_DIALOG_COPY.startingBalanceLabel}
      </FieldLabel>
      <CurrencyInput
        id={id}
        amount={amount}
        disabled={disabled}
        aria-describedby={hintId}
        onAmountChange={onAmountChange}
      />
      <p id={hintId} className="text-sm text-muted-foreground">
        {CREATE_ACCOUNT_DIALOG_COPY.startingBalanceHint}
      </p>
    </div>
  );
}
