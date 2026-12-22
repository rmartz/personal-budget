"use client";

import { useState } from "react";

import { CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { CreditCardDialogView } from "@/components/credit-cards/CreditCardDialog/CreditCardDialogView";
import type { CreditCardInput } from "@/lib/credit-cards/schema";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface CreditCardDialogProps {
  /** The card to edit; absent to add one. Key the dialog by it. */
  card?: CreditCard;
  /**
   * An attempt may have been saved (`useIdempotentCreate`): the fields are
   * locked and it can only be sent again unchanged, or cancelled.
   */
  mustRetry?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: CreditCardInput) => Promise<unknown>;
  open: boolean;
}

export function CreditCardDialog({
  card,
  mustRetry = false,
  onOpenChange,
  onSubmit,
  open,
}: CreditCardDialogProps) {
  const [name, setName] = useState(card?.name ?? "");
  const [nameError, setNameError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setName(card?.name ?? "");
      setNameError(undefined);
      setSubmitError(undefined);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    setSubmitError(undefined);
    const trimmed = name.trim();
    setNameError(
      trimmed === ""
        ? FORM_ERRORS_COPY.requiredField({ field: COPY.nameLabel })
        : undefined,
    );
    if (trimmed === "") return;

    setIsSubmitting(true);
    try {
      await onSubmit({ name: trimmed });
      setName(card === undefined ? "" : trimmed);
      onOpenChange(false);
    } catch {
      setSubmitError(COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <CreditCardDialogView
      isEditing={card !== undefined}
      isSubmitting={isSubmitting}
      mustRetry={mustRetry}
      name={name}
      nameError={nameError}
      onNameChange={setName}
      onOpenChange={handleOpenChange}
      onSubmit={() => void handleSubmit()}
      open={open}
      submitError={mustRetry ? COPY.unclearAddError : submitError}
    />
  );
}
