"use client";

import { useState } from "react";

import { CREATE_EXPENSE_DIALOG_COPY } from "@/components/reconcile/CreateExpenseDialog.copy";
import { CreateExpenseDialogView } from "@/components/reconcile/CreateExpenseDialogView";
import { availableCardId } from "@/lib/credit-cards/available-cards";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface CreateExpenseInput {
  cardId: string | undefined;
  isFixed: boolean;
  name: string;
  typicalAmount: number;
}

export interface CreateExpenseDialogProps {
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateExpenseInput) => Promise<void>;
}

export function CreateExpenseDialog({
  cards,
  open,
  onOpenChange,
  onSubmit,
}: CreateExpenseDialogProps) {
  const [name, setName] = useState("");
  const [chosenCardId, setChosenCardId] = useState<string>();
  const [isFixed, setIsFixed] = useState(true);
  const [typicalAmount, setTypicalAmount] = useState("");

  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [typicalAmountError, setTypicalAmountError] = useState<
    string | undefined
  >(undefined);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The card can be deleted elsewhere while the dialog is open.
  const cardId = availableCardId(chosenCardId, cards);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setName("");
      setChosenCardId(undefined);
      setIsFixed(true);
      setTypicalAmount("");
      setNameError(undefined);
      setTypicalAmountError(undefined);
      setSubmitError(undefined);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    setSubmitError(undefined);
    let valid = true;

    if (name.trim() === "") {
      setNameError(
        FORM_ERRORS_COPY.requiredField({
          field: CREATE_EXPENSE_DIALOG_COPY.nameLabel,
        }),
      );
      valid = false;
    } else {
      setNameError(undefined);
    }

    const parsed = Number(typicalAmount);
    if (typicalAmount.trim() === "") {
      setTypicalAmountError(
        FORM_ERRORS_COPY.requiredField({
          // The label the field shows.
          field: isFixed
            ? CREATE_EXPENSE_DIALOG_COPY.amountLabel
            : CREATE_EXPENSE_DIALOG_COPY.amountLabelVaries,
        }),
      );
      valid = false;
    } else if (isNaN(parsed) || parsed <= 0 || !isFinite(parsed)) {
      setTypicalAmountError(CREATE_EXPENSE_DIALOG_COPY.amountInvalidError);
      valid = false;
    } else {
      setTypicalAmountError(undefined);
    }

    if (!valid) return;

    setIsSubmitting(true);
    try {
      await onSubmit({
        cardId,
        isFixed,
        name: name.trim(),
        typicalAmount: parsed,
      });
      handleOpenChange(false);
    } catch {
      setSubmitError(CREATE_EXPENSE_DIALOG_COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <CreateExpenseDialogView
      open={open}
      onOpenChange={handleOpenChange}
      name={name}
      onNameChange={setName}
      cardId={cardId}
      cards={cards}
      onCardIdChange={setChosenCardId}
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
