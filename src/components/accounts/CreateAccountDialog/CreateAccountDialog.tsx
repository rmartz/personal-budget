"use client";

import { useState } from "react";

import { CREATE_ACCOUNT_DIALOG_COPY } from "@/components/accounts/copy";
import { CreateAccountDialogView } from "@/components/accounts/CreateAccountDialog/CreateAccountDialogView";
import { parseTargetFloat } from "@/components/accounts/parse-target-float";
import type { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";

export interface CreateAccountInput {
  name: string;
  type: ReconciliationAccountTier;
  /** The reserve; absent when left blank, which counts as 0. */
  targetFloat: number | undefined;
  /** What the account holds now; absent when left blank. */
  startingBalance: number | undefined;
}

export interface CreateAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: CreateAccountInput) => Promise<unknown>;
  /**
   * An attempt may have been saved (`useIdempotentCreate`): the fields are
   * locked and it can only be sent again unchanged, or cancelled.
   */
  mustRetry?: boolean;
}

export function CreateAccountDialog({
  open,
  onOpenChange,
  onSubmit,
  mustRetry = false,
}: CreateAccountDialogProps) {
  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState<
    ReconciliationAccountTier | undefined
  >(undefined);
  const [targetFloat, setTargetFloat] = useState("");
  const [startingBalance, setStartingBalance] = useState<number | undefined>(
    undefined,
  );
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [accountTypeError, setAccountTypeError] = useState<string | undefined>(
    undefined,
  );
  const [targetFloatError, setTargetFloatError] = useState<string | undefined>(
    undefined,
  );
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isSubmitting) return;
    if (!nextOpen) {
      setName("");
      setAccountType(undefined);
      setTargetFloat("");
      setStartingBalance(undefined);
      setNameError(undefined);
      setAccountTypeError(undefined);
      setTargetFloatError(undefined);
      setSubmitError(undefined);
    }
    onOpenChange(nextOpen);
  }

  function handleTargetFloatChange(value: string) {
    setTargetFloat(value);
    setTargetFloatError(undefined);
  }

  async function handleSubmit() {
    if (isSubmitting) return;
    setSubmitError(undefined);
    let valid = true;
    let validatedName = "";
    let validatedType: ReconciliationAccountTier | undefined;

    if (name.trim() === "") {
      setNameError(
        FORM_ERRORS_COPY.requiredField({
          field: CREATE_ACCOUNT_DIALOG_COPY.nameLabel,
        }),
      );
      valid = false;
    } else {
      setNameError(undefined);
      validatedName = name.trim();
    }

    if (accountType === undefined) {
      setAccountTypeError(
        FORM_ERRORS_COPY.requiredField({
          field: CREATE_ACCOUNT_DIALOG_COPY.typeLabel,
        }),
      );
      valid = false;
    } else {
      setAccountTypeError(undefined);
      validatedType = accountType;
    }

    const parsedTargetFloat = parseTargetFloat(targetFloat);
    setTargetFloatError(parsedTargetFloat.error);
    if (parsedTargetFloat.error !== undefined) valid = false;

    if (!valid || validatedType === undefined) return;

    setIsSubmitting(true);
    try {
      await onSubmit({
        name: validatedName,
        type: validatedType,
        targetFloat: parsedTargetFloat.value,
        startingBalance,
      });
      handleOpenChange(false);
    } catch (error) {
      setSubmitError(
        error instanceof MonthClosedError
          ? CREATE_ACCOUNT_DIALOG_COPY.monthClosedError
          : CREATE_ACCOUNT_DIALOG_COPY.submitError,
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <CreateAccountDialogView
      open={open}
      onOpenChange={handleOpenChange}
      name={name}
      onNameChange={setName}
      accountType={accountType}
      onAccountTypeChange={setAccountType}
      targetFloat={targetFloat}
      onTargetFloatChange={handleTargetFloatChange}
      startingBalance={startingBalance}
      onStartingBalanceChange={setStartingBalance}
      nameError={nameError}
      accountTypeError={accountTypeError}
      targetFloatError={targetFloatError}
      submitError={
        mustRetry ? CREATE_ACCOUNT_DIALOG_COPY.unclearError : submitError
      }
      onSubmit={() => void handleSubmit()}
      isSubmitting={isSubmitting}
      mustRetry={mustRetry}
    />
  );
}
