"use client";

import { BillAmountTabs } from "@/components/bills/BillDialog/BillAmountTabs";
import { BILL_DIALOG_COPY as COPY } from "@/components/bills/BillDialog/BillDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";

export interface BillNameAmountFieldsProps {
  idPrefix: string;
  name: string;
  amount: string;
  /** The amount is the same every time, so it isn't an estimate. */
  isFixed: boolean;
  nameError: string | undefined;
  amountError: string | undefined;
  onNameChange: (name: string) => void;
  onAmountChange: (amount: string) => void;
  onIsFixedChange: (isFixed: boolean) => void;
}

/** The Bill dialog's name, and its amount and whether that varies. */
export function BillNameAmountFields({
  idPrefix,
  name,
  amount,
  isFixed,
  nameError,
  amountError,
  onNameChange,
  onAmountChange,
  onIsFixedChange,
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
      <BillAmountTabs
        idPrefix={idPrefix}
        amount={amount}
        error={amountError}
        isFixed={isFixed}
        onAmountChange={onAmountChange}
        onIsFixedChange={onIsFixedChange}
      />
    </>
  );
}
