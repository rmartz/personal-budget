"use client";

import { useState } from "react";

import { CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { CreditCardDialogView } from "@/components/credit-cards/CreditCardDialog/CreditCardDialogView";
import type { CreditCardInput } from "@/lib/credit-cards/schema";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

export interface CreditCardDialogProps {
  /** The card to edit; absent to add one. Key the dialog by it. */
  card?: CreditCard;
  /** A name to start a new card with. Key the dialog by it. */
  initialName?: string;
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
  initialName = "",
  mustRetry = false,
  onOpenChange,
  onSubmit,
  open,
}: CreditCardDialogProps) {
  const startName = card?.name ?? initialName;
  const [name, setName] = useState(startName);
  const [nameError, setNameError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setName(startName);
      setNameError(undefined);
      setSubmitError(undefined);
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
