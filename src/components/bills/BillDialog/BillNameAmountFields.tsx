"use client";

import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";

export interface BillNameAmountFieldsProps {
  idPrefix: string;
  name: string;
  amount: string;
  nameError: string | undefined;
  amountError: string | undefined;
  onNameChange: (name: string) => void;
  onAmountChange: (amount: string) => void;
}

/** The Bill dialog's name and amount. */
export function BillNameAmountFields({
  idPrefix,
  name,
  amount,
  nameError,
  amountError,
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
        onValueChange={onAmountChange}
      />
    </>
  );
}
