"use client";

import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { fundingText } from "@/components/bills/funding-text";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import type { FundingHint } from "@/lib/bills/bill-funding";

export interface BillNameAmountFieldsProps {
  idPrefix: string;
  name: string;
  amount: string;
  nameError: string | undefined;
  amountError: string | undefined;
  /** What the Bill collects a month, said under its amount. */
  hint: FundingHint | undefined;
  onNameChange: (name: string) => void;
  onAmountChange: (amount: string) => void;
}

/** The Bill dialog's name, and its amount with what it collects a month. */
export function BillNameAmountFields({
  idPrefix,
  name,
  amount,
  nameError,
  amountError,
  hint,
  onNameChange,
  onAmountChange,
}: BillNameAmountFieldsProps) {
  return (
    <>
      <GoalFormField
        id={`${idPrefix}-name`}
        label={COPY.nameLabel}
        placeholder={COPY.namePlaceholder}
        value={name}
        error={nameError}
        onValueChange={onNameChange}
      />
      <GoalFormField
        id={`${idPrefix}-amount`}
        label={COPY.amountLabel}
        currency
        value={amount}
        error={amountError}
        note={
          hint !== undefined && (
            <p role="status" className="text-xs text-muted-foreground">
              {fundingText(hint)}
            </p>
          )
        }
        onValueChange={onAmountChange}
      />
    </>
  );
}
