"use client";

import { useState } from "react";

import { HOLDING_DIALOG_COPY } from "@/components/investments/HoldingDialog/HoldingDialog.copy";
import { HoldingDialogView } from "@/components/investments/HoldingDialog/HoldingDialogView";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { HoldingValueSaveError } from "@/lib/reconciliation/holding-value-save-error";

export type HoldingInput = Pick<InvestmentAccount, "name" | "targetPercent">;

export interface HoldingDialogProps {
  /** The holding to edit; omitted when adding one. */
  holding?: InvestmentAccount;
  onClose: () => void;
  /**
   * Saves the holding. When adding, `currentValue` is the value entered for
   * this month's Reconcile balance, or undefined when left blank (#1132).
   */
  onSubmit: (data: HoldingInput, currentValue?: number) => Promise<unknown>;
  /**
   * The holding was added but its value is still to be saved: saving again
   * saves only the value, so the name and target can't change meanwhile.
   */
  valuePending?: boolean;
}

function targetPercentErrorFor(value: string): string | undefined {
  if (value.trim() === "") {
    return FORM_ERRORS_COPY.requiredField({
      field: HOLDING_DIALOG_COPY.targetPercentField,
    });
  }
  const parsed = Number(value);
  return parsed >= 0 && parsed <= 100
    ? undefined
    : HOLDING_DIALOG_COPY.targetPercentInvalidError;
}

/**
 * Adds or edits a holding. Mount it to open it, so each opening starts from
 * the holding's current values. Targets that don't total 100% are allowed:
 * holdings are entered one at a time, and the page says what they total.
 */
export function HoldingDialog({
  holding,
  onClose,
  onSubmit,
  valuePending = false,
}: HoldingDialogProps) {
  const isAdding = holding === undefined;
  const [name, setName] = useState(holding?.name ?? "");
  const [currentValue, setCurrentValue] = useState<number | undefined>(
    undefined,
  );
  const [targetPercent, setTargetPercent] = useState(
    holding === undefined ? "" : String(holding.targetPercent),
  );
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [targetPercentError, setTargetPercentError] = useState<
    string | undefined
  >(undefined);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The holding was added, but its month closed before its value was saved.
  const [isMonthClosed, setIsMonthClosed] = useState(false);

  async function handleSubmit() {
    if (isSubmitting || isMonthClosed) return;
    const trimmedName = name.trim();
    const nextNameError =
      trimmedName === ""
        ? FORM_ERRORS_COPY.requiredField({
            field: HOLDING_DIALOG_COPY.nameLabel,
          })
        : undefined;
    const nextTargetPercentError = targetPercentErrorFor(targetPercent);
    setNameError(nextNameError);
    setTargetPercentError(nextTargetPercentError);
    setSubmitError(undefined);
    if (nextNameError !== undefined || nextTargetPercentError !== undefined) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(
        { name: trimmedName, targetPercent: Number(targetPercent) },
        currentValue,
      );
      onClose();
    } catch (error) {
      const valueError =
        error instanceof HoldingValueSaveError ? error : undefined;
      setIsMonthClosed(valueError?.monthClosed ?? false);
      setSubmitError(
        valueError === undefined
          ? HOLDING_DIALOG_COPY.submitError
          : valueError.monthClosed
            ? HOLDING_DIALOG_COPY.monthClosedError
            : HOLDING_DIALOG_COPY.currentValueSaveError,
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <HoldingDialogView
      currentValue={currentValue}
      isHoldingSaved={valuePending || isMonthClosed}
      isSaveBlocked={isMonthClosed}
      isSubmitting={isSubmitting}
      name={name}
      nameError={nameError}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      onCurrentValueChange={isAdding ? setCurrentValue : undefined}
      onNameChange={setName}
      onSubmit={() => void handleSubmit()}
      onTargetPercentChange={setTargetPercent}
      submitError={submitError}
      targetPercent={targetPercent}
      targetPercentError={targetPercentError}
      title={
        isAdding ? HOLDING_DIALOG_COPY.addTitle : HOLDING_DIALOG_COPY.editTitle
      }
    />
  );
}
