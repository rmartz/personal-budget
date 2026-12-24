"use client";

import { useState } from "react";

import { CREDIT_CARD_DIALOG_COPY as COPY } from "@/components/credit-cards/CreditCardDialog/CreditCardDialog.copy";
import { CreditCardDialogView } from "@/components/credit-cards/CreditCardDialog/CreditCardDialogView";
import type { CreditCardInput } from "@/lib/credit-cards/schema";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface CreditCardDialogProps {
  /** The cash accounts the card can name; undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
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

/**
 * The choice, unless the accounts have loaded and it names none of the type:
 * an account deleted or moved to another type reads as any account of it.
 */
function keptChoice(
  accounts: ReconciliationAccount[] | undefined,
  tier: ReconciliationAccountTier,
  accountId: string | undefined,
): string | undefined {
  return accounts === undefined ||
    accounts.some((a) => a.id === accountId && a.tier === tier)
    ? accountId
    : undefined;
}

export function CreditCardDialog({
  accounts,
  card,
  mustRetry = false,
  onOpenChange,
  onSubmit,
  open,
}: CreditCardDialogProps) {
  const [name, setName] = useState(card?.name ?? "");
  const [nameError, setNameError] = useState<string>();
  const [chosenPaying, setChosenPaying] = useState(card?.payingAccountId);
  const [chosenReserve, setChosenReserve] = useState(card?.reserveAccountId);
  const [dueDay, setDueDay] = useState(card?.dueDay);
  const payingAccountId = keptChoice(
    accounts,
    ReconciliationAccountTier.ShortTerm,
    chosenPaying,
  );
  const reserveAccountId = keptChoice(
    accounts,
    ReconciliationAccountTier.Reserve,
    chosenReserve,
  );
  const [submitError, setSubmitError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setName(card?.name ?? "");
      setChosenPaying(card?.payingAccountId);
      setChosenReserve(card?.reserveAccountId);
      setDueDay(card?.dueDay);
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
      await onSubmit({
        dueDay,
        name: trimmed,
        payingAccountId,
        reserveAccountId,
      });
      if (card === undefined) {
        setName("");
        setChosenPaying(undefined);
        setChosenReserve(undefined);
        setDueDay(undefined);
      } else {
        setName(trimmed);
      }
      onOpenChange(false);
    } catch {
      setSubmitError(COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <CreditCardDialogView
      accounts={accounts}
      dueDay={dueDay}
      isEditing={card !== undefined}
      isSubmitting={isSubmitting}
      mustRetry={mustRetry}
      name={name}
      nameError={nameError}
      onDueDayChange={setDueDay}
      onNameChange={setName}
      onOpenChange={handleOpenChange}
      onPayingAccountChange={setChosenPaying}
      onReserveAccountChange={setChosenReserve}
      onSubmit={() => void handleSubmit()}
      open={open}
      payingAccountId={payingAccountId}
      reserveAccountId={reserveAccountId}
      submitError={mustRetry ? COPY.unclearAddError : submitError}
    />
  );
}
