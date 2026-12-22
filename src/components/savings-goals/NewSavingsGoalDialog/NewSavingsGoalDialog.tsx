"use client";

import { useState } from "react";

import { alreadySavedError } from "@/components/savings-goals/AlreadySavedField";
import { NEW_SAVINGS_GOAL_DIALOG_COPY } from "@/components/savings-goals/NewSavingsGoalDialog/NewSavingsGoalDialog.copy";
import {
  type NewGoalLedgerPicker,
  NewSavingsGoalDialogView,
} from "@/components/savings-goals/NewSavingsGoalDialog/NewSavingsGoalDialogView";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface NewSavingsGoalDialogProps {
  /**
   * Lets the user pick the goal's ledger (#1115); leave out to keep it in the
   * ledger the dialog was opened from.
   */
  ledgerPicker?: NewGoalLedgerPicker;
  /**
   * The goal's ledger: a target typed above its cash cap shows a warning that
   * names it.
   */
  ledger?: CashCapLedger;
  /**
   * The ledger's free money a goal created now would start from (#849);
   * leave out to offer no "Already saved".
   */
  freeMoney?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (
    name: string,
    targetAmount: number,
    alreadySaved?: number,
  ) => Promise<unknown>;
}

export function NewSavingsGoalDialog({
  ledgerPicker,
  ledger,
  freeMoney,
  open,
  onOpenChange,
  onSubmit,
}: NewSavingsGoalDialogProps) {
  const [alreadySaved, setAlreadySaved] = useState<number | undefined>();
  const [savedError, setSavedError] = useState<string | undefined>();
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [targetAmountError, setTargetAmountError] = useState<
    string | undefined
  >(undefined);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setName("");
      setTargetAmount("");
      setAlreadySaved(undefined);
      setSavedError(undefined);
      setNameError(undefined);
      setTargetAmountError(undefined);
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
          field: NEW_SAVINGS_GOAL_DIALOG_COPY.nameLabel,
        }),
      );
      valid = false;
    } else {
      setNameError(undefined);
    }

    const parsed = parseFloat(targetAmount);
    if (targetAmount.trim() === "") {
      setTargetAmountError(
        FORM_ERRORS_COPY.requiredField({
          field: NEW_SAVINGS_GOAL_DIALOG_COPY.targetAmountLabel,
        }),
      );
      valid = false;
    } else if (isNaN(parsed) || parsed <= 0) {
      setTargetAmountError(NEW_SAVINGS_GOAL_DIALOG_COPY.targetAmountError);
      valid = false;
    } else {
      setTargetAmountError(undefined);
    }

    const nextSavedError =
      freeMoney === undefined
        ? undefined
        : alreadySavedError(alreadySaved, parsed);
    setSavedError(nextSavedError);
    if (nextSavedError !== undefined) valid = false;

    if (!valid) return;

    setIsSubmitting(true);
    try {
      await (freeMoney === undefined
        ? onSubmit(name.trim(), parsed)
        : onSubmit(name.trim(), parsed, alreadySaved));
      handleOpenChange(false);
    } catch {
      setSubmitError(NEW_SAVINGS_GOAL_DIALOG_COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <NewSavingsGoalDialogView
      ledgerPicker={
        ledgerPicker && {
          ...ledgerPicker,
          // "Already saved" is checked against one ledger's free money, so
          // an amount typed for another ledger is never carried over.
          onLedgerChange: (nextLedgerId) => {
            setAlreadySaved(undefined);
            setSavedError(undefined);
            ledgerPicker.onLedgerChange(nextLedgerId);
          },
        }
      }
      alreadySaved={alreadySaved}
      alreadySavedError={savedError}
      ledger={ledger}
      freeMoney={freeMoney}
      onAlreadySavedChange={setAlreadySaved}
      open={open}
      onOpenChange={handleOpenChange}
      name={name}
      onNameChange={setName}
      targetAmount={targetAmount}
      onTargetAmountChange={setTargetAmount}
      nameError={nameError}
      targetAmountError={targetAmountError}
      submitError={submitError}
      onSubmit={() => void handleSubmit()}
      isSubmitting={isSubmitting}
    />
  );
}
