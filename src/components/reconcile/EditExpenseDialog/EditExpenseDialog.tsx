"use client";

import { useState } from "react";

import { EDIT_EXPENSE_DIALOG_COPY } from "@/components/reconcile/EditExpenseDialog/EditExpenseDialog.copy";
import { EditExpenseDialogView } from "@/components/reconcile/EditExpenseDialog/EditExpenseDialogView";
import {
  availablePaidFrom,
  type ExpensePaidFrom,
  paidFromOf,
} from "@/lib/expenses/paid-from";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface EditExpenseInput {
  isFixed: boolean;
  name: string;
  paidFrom: ExpensePaidFrom;
  typicalAmount: number;
}

export interface EditExpenseDialogProps {
  /** Undefined until the accounts load. */
  accounts: ReconciliationAccount[] | undefined;
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  expense: ReconciliationExpense | undefined;
  onOpenChange: (open: boolean) => void;
  onSubmit: (id: string, data: EditExpenseInput) => Promise<unknown>;
  open: boolean;
}

export function EditExpenseDialog({
  accounts,
  cards,
  expense,
  onOpenChange,
  onSubmit,
  open,
}: EditExpenseDialogProps) {
  const [name, setName] = useState(expense?.name ?? "");
  const [chosenPaidFrom, setChosenPaidFrom] = useState(
    paidFromOf(expense ?? {}),
  );
  const [isFixed, setIsFixed] = useState(expense?.isFixed ?? false);
  const [typicalAmount, setTypicalAmount] = useState(
    expense?.typicalAmount !== undefined ? String(expense.typicalAmount) : "",
  );
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [typicalAmountError, setTypicalAmountError] = useState<
    string | undefined
  >(undefined);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The account or card can be deleted elsewhere while the dialog is open.
  const paidFrom = availablePaidFrom(chosenPaidFrom, accounts, cards);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setNameError(undefined);
      setTypicalAmountError(undefined);
      setSubmitError(undefined);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    if (isSubmitting || expense === undefined) return;
    setSubmitError(undefined);
    let valid = true;
    let validatedName = "";

    if (name.trim() === "") {
      setNameError(
        FORM_ERRORS_COPY.requiredField({
          field: EDIT_EXPENSE_DIALOG_COPY.nameLabel,
        }),
      );
      valid = false;
    } else {
      setNameError(undefined);
      validatedName = name.trim();
    }

    const parsed = parseFloat(typicalAmount);
    if (typicalAmount.trim() === "") {
      setTypicalAmountError(
        FORM_ERRORS_COPY.requiredField({
          // The label the field shows.
          field: isFixed
            ? EDIT_EXPENSE_DIALOG_COPY.amountLabel
            : EDIT_EXPENSE_DIALOG_COPY.amountLabelVaries,
        }),
      );
      valid = false;
    } else if (isNaN(parsed) || parsed <= 0) {
      setTypicalAmountError(EDIT_EXPENSE_DIALOG_COPY.amountInvalidError);
      valid = false;
    } else {
      setTypicalAmountError(undefined);
    }

    if (!valid) return;

    setIsSubmitting(true);
    try {
      await onSubmit(expense.id, {
        isFixed,
        name: validatedName,
        paidFrom,
        typicalAmount: parsed,
      });
      handleOpenChange(false);
    } catch {
      setSubmitError(EDIT_EXPENSE_DIALOG_COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <EditExpenseDialogView
      open={open}
      onOpenChange={handleOpenChange}
      name={name}
      onNameChange={setName}
      accounts={accounts}
      cards={cards}
      onPaidFromChange={setChosenPaidFrom}
      paidFrom={paidFrom}
      isFixed={isFixed}
      onIsFixedChange={setIsFixed}
      typicalAmount={typicalAmount}
      onTypicalAmountChange={setTypicalAmount}
      nameError={nameError}
      typicalAmountError={typicalAmountError}
      submitError={submitError}
      onSubmit={() => void handleSubmit()}
      isSubmitting={isSubmitting}
    />
  );
}
