"use client";

import { useState } from "react";

import { EDIT_ACCOUNT_DIALOG_COPY } from "@/components/accounts/EditAccountDialog/EditAccountDialog.copy";
import { EditAccountDialogView } from "@/components/accounts/EditAccountDialog/EditAccountDialogView";
import { parseTargetFloat } from "@/components/accounts/parse-target-float";
import { accountReferences, rolesLeaving } from "@/lib/accounts/account-roles";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface EditAccountInput {
  name: string;
  /** The reserve; absent when blank, and saving that removes a stored one. */
  targetFloat: number | undefined;
  tier: ReconciliationAccountTier;
}

export interface EditAccountDialogProps {
  account: ReconciliationAccount | undefined;
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  /** Undefined until the expenses load. */
  expenses: ReconciliationExpense[] | undefined;
  onOpenChange: (open: boolean) => void;
  onSubmit: (id: string, data: EditAccountInput) => Promise<unknown>;
  open: boolean;
}

export function EditAccountDialog({
  account,
  cards,
  expenses,
  onOpenChange,
  onSubmit,
  open,
}: EditAccountDialogProps) {
  const [name, setName] = useState(account?.name ?? "");
  const [targetFloat, setTargetFloat] = useState(
    account?.targetFloat !== undefined ? String(account.targetFloat) : "",
  );
  const [tier, setTier] = useState(
    account?.tier ?? ReconciliationAccountTier.ShortTerm,
  );
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [targetFloatError, setTargetFloatError] = useState<string | undefined>(
    undefined,
  );
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // A new type that can't fill the account's role clears what names it.
  const leaving = account === undefined ? [] : rolesLeaving(account.tier, tier);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setNameError(undefined);
      setTargetFloatError(undefined);
      setSubmitError(undefined);
    }
    onOpenChange(nextOpen);
  }

  function handleTierChange(nextTier: ReconciliationAccountTier) {
    setTier(nextTier);
    setTargetFloatError(undefined);
  }

  function handleTargetFloatChange(value: string) {
    setTargetFloat(value);
    setTargetFloatError(undefined);
  }

  async function handleSubmit() {
    if (isSubmitting || account === undefined) return;
    setSubmitError(undefined);
    let valid = true;
    let validatedName = "";

    if (name.trim() === "") {
      setNameError(
        FORM_ERRORS_COPY.requiredField({
          field: EDIT_ACCOUNT_DIALOG_COPY.nameLabel,
        }),
      );
      valid = false;
    } else {
      setNameError(undefined);
      validatedName = name.trim();
    }

    const parsedTargetFloat = parseTargetFloat(targetFloat);
    setTargetFloatError(parsedTargetFloat.error);
    if (parsedTargetFloat.error !== undefined) valid = false;

    if (!valid) return;

    setIsSubmitting(true);
    try {
      await onSubmit(account.id, {
        name: validatedName,
        targetFloat: parsedTargetFloat.value,
        tier,
      });
      handleOpenChange(false);
    } catch {
      setSubmitError(EDIT_ACCOUNT_DIALOG_COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <EditAccountDialogView
      open={open}
      onOpenChange={handleOpenChange}
      name={name}
      onNameChange={setName}
      targetFloat={targetFloat}
      onTargetFloatChange={handleTargetFloatChange}
      tier={tier}
      onTierChange={handleTierChange}
      tierChange={
        leaving.length === 0 || account === undefined
          ? undefined
          : {
              references:
                expenses === undefined || cards === undefined
                  ? undefined
                  : accountReferences(account.id, leaving, expenses, cards),
            }
      }
      nameError={nameError}
      targetFloatError={targetFloatError}
      submitError={submitError}
      onSubmit={() => void handleSubmit()}
      isSubmitting={isSubmitting}
    />
  );
}
