"use client";

import { useState } from "react";

import { CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { CreditCardDialogView } from "@/components/credit-cards/CreditCardDialog/CreditCardDialogView";
import type { CreditCardInput } from "@/lib/credit-cards/schema";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import { isUnclearFailure } from "@/lib/http/request-refused-error";

export interface CreditCardDialogProps {
  /** The card to edit; absent to add one. Key the dialog by it. */
  card?: CreditCard;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: CreditCardInput) => Promise<unknown>;
  open: boolean;
}

export function CreditCardDialog({
  card,
  onOpenChange,
  onSubmit,
  open,
}: CreditCardDialogProps) {
  const [name, setName] = useState(card?.name ?? "");
  const [nameError, setNameError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  // An add that may have been saved can only be sent again unchanged, under
  // the same key, so the retry can't add a second card (#985).
  const [mustRetry, setMustRetry] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setName(card?.name ?? "");
      setNameError(undefined);
      setSubmitError(undefined);
      setMustRetry(false);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    setSubmitError(undefined);
    const trimmed = name.trim();
    setNameError(trimmed === "" ? COPY.nameRequiredError : undefined);
    if (trimmed === "") return;

    setIsSubmitting(true);
    try {
      await onSubmit({ name: trimmed });
      setName(card === undefined ? "" : trimmed);
      setMustRetry(false);
      onOpenChange(false);
    } catch (error) {
      const unclear = card === undefined && isUnclearFailure(error);
      setMustRetry(unclear);
      setSubmitError(unclear ? COPY.unclearAddError : COPY.submitError);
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
      submitError={submitError}
    />
  );
}
