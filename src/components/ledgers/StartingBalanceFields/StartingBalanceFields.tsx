"use client";

import { CurrencyInput } from "@/components/currency-input/CurrencyInput";
import { FieldLabel } from "@/components/field-label/FieldLabel";
import { FieldLegend } from "@/components/field-label/FieldLegend";
import { STARTING_BALANCE_FIELDS_COPY } from "@/components/ledgers/StartingBalanceFields/StartingBalanceFields.copy";

export interface StartingBalanceFieldsProps {
  /** Prefix for the inputs' ids, unique on the page. */
  idPrefix: string;
  cash: number | undefined;
  invested: number | undefined;
  disabled: boolean;
  /** The line under the fields, which differs between create and edit. */
  hint: string;
  onCashChange: (amount: number | undefined) => void;
  onInvestedChange: (amount: number | undefined) => void;
}

/**
 * A ledger's starting cash and starting investment, as one optional group
 * (#849, #1110). New ledger and Edit ledger both use it, so the two match; it
 * is self-contained so it can move into an "Advanced" section (#1104).
 */
export function StartingBalanceFields({
  idPrefix,
  cash,
  invested,
  disabled,
  hint,
  onCashChange,
  onInvestedChange,
}: StartingBalanceFieldsProps) {
  const cashId = `${idPrefix}-starting-cash`;
  const investedId = `${idPrefix}-starting-invested`;
  const hintId = `${idPrefix}-starting-hint`;
  return (
    <fieldset className="grid grid-cols-2 gap-x-3 gap-y-1.5">
      <FieldLegend optional className="col-span-2 mb-3">
        {STARTING_BALANCE_FIELDS_COPY.legend}
      </FieldLegend>
      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={cashId} className="font-normal">
          {STARTING_BALANCE_FIELDS_COPY.cashLabel}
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
      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={investedId} className="font-normal">
          {STARTING_BALANCE_FIELDS_COPY.investedLabel}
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
        {hint}
      </p>
    </fieldset>
  );
}
