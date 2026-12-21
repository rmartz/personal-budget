"use client";

import { CurrencyInput } from "@/components/currency-input/CurrencyInput";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { EDIT_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";

export interface StartingBalanceFieldsProps {
  ledgerId: string;
  cash: number | undefined;
  invested: number | undefined;
  disabled: boolean;
  onCashChange: (amount: number | undefined) => void;
  onInvestedChange: (amount: number | undefined) => void;
}

/**
 * Edit ledger's Starting cash and Starting invested (#849): the two parts of
 * the ledger's starting balance, shown only while it can still change.
 */
export function StartingBalanceFields({
  ledgerId,
  cash,
  invested,
  disabled,
  onCashChange,
  onInvestedChange,
}: StartingBalanceFieldsProps) {
  const cashId = `edit-ledger-starting-cash-${ledgerId}`;
  const investedId = `edit-ledger-starting-invested-${ledgerId}`;
  const hintId = `edit-ledger-starting-hint-${ledgerId}`;
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="flex flex-col justify-end gap-1.5">
        <FieldLabel htmlFor={cashId} optional>
          {EDIT_LEDGER_DIALOG_COPY.startingCashLabel}
        </FieldLabel>
        <CurrencyInput
          emptyIsZero
          id={cashId}
          amount={cash}
          onAmountChange={onCashChange}
          nonNegative
          disabled={disabled}
          aria-describedby={hintId}
        />
      </div>
      <div className="flex flex-col justify-end gap-1.5">
        <FieldLabel htmlFor={investedId} optional>
          {EDIT_LEDGER_DIALOG_COPY.startingInvestedLabel}
        </FieldLabel>
        <CurrencyInput
          emptyIsZero
          id={investedId}
          amount={invested}
          onAmountChange={onInvestedChange}
          nonNegative
          disabled={disabled}
          aria-describedby={hintId}
        />
      </div>
      <p id={hintId} className="col-span-2 text-xs text-muted-foreground">
        {EDIT_LEDGER_DIALOG_COPY.startingHint}
      </p>
    </div>
  );
}
