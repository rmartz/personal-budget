"use client";

import { AlreadySavedField } from "@/components/savings-goals/AlreadySavedField";
import { NEW_SAVINGS_GOAL_DIALOG_COPY } from "@/components/savings-goals/NewSavingsGoalDialog/NewSavingsGoalDialog.copy";
import { TargetCashCapWarning } from "@/components/savings-goals/TargetCashCapWarning";
import { Button } from "@/components/ui/button";
import {
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** The target input points at the cash-cap warning with this id. */
const CASH_CAP_WARNING_ID = "new-savings-goal-target-amount-cash-cap";

export interface NewSavingsGoalDialogViewProps {
  /** "Already saved" (#849), shown when `freeMoney` is known. */
  alreadySaved?: number;
  alreadySavedError?: string;
  /**
   * The ledger's free money a goal created now would start from; leave out
   * to offer no "Already saved".
   */
  freeMoney?: number;
  onAlreadySavedChange?: (amount: number | undefined) => void;
  /** The ledger's cash cap: a target typed above it shows a warning. */
  cashCap?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  onNameChange: (value: string) => void;
  targetAmount: string;
  onTargetAmountChange: (value: string) => void;
  nameError: string | undefined;
  targetAmountError: string | undefined;
  submitError: string | undefined;
  onSubmit: () => void;
  isSubmitting: boolean;
}

export function NewSavingsGoalDialogView({
  alreadySaved,
  alreadySavedError,
  freeMoney,
  onAlreadySavedChange,
  cashCap,
  open,
  onOpenChange,
  name,
  onNameChange,
  targetAmount,
  onTargetAmountChange,
  nameError,
  targetAmountError,
  submitError,
  onSubmit,
  isSubmitting,
}: NewSavingsGoalDialogViewProps) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>{NEW_SAVINGS_GOAL_DIALOG_COPY.title}</DialogTitle>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="new-savings-goal-name">
                  {NEW_SAVINGS_GOAL_DIALOG_COPY.nameLabel}
                </Label>
                <Input
                  id="new-savings-goal-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    onNameChange(e.target.value);
                  }}
                  placeholder={NEW_SAVINGS_GOAL_DIALOG_COPY.namePlaceholder}
                  aria-invalid={nameError !== undefined}
                  aria-describedby={
                    nameError !== undefined
                      ? "new-savings-goal-name-error"
                      : undefined
                  }
                />
                {nameError !== undefined && (
                  <p
                    id="new-savings-goal-name-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {nameError}
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="new-savings-goal-target-amount">
                  {NEW_SAVINGS_GOAL_DIALOG_COPY.targetAmountLabel}
                </Label>
                <Input
                  id="new-savings-goal-target-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={targetAmount}
                  onChange={(e) => {
                    onTargetAmountChange(e.target.value);
                  }}
                  placeholder={
                    NEW_SAVINGS_GOAL_DIALOG_COPY.targetAmountPlaceholder
                  }
                  aria-invalid={targetAmountError !== undefined}
                  aria-describedby={
                    targetAmountError !== undefined
                      ? `new-savings-goal-target-amount-error ${CASH_CAP_WARNING_ID}`
                      : CASH_CAP_WARNING_ID
                  }
                />
                {targetAmountError !== undefined && (
                  <p
                    id="new-savings-goal-target-amount-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {targetAmountError}
                  </p>
                )}
                <TargetCashCapWarning
                  cashCap={cashCap}
                  className="text-sm empty:-mt-1.5"
                  id={CASH_CAP_WARNING_ID}
                  targetAmount={targetAmount}
                />
              </div>
              {freeMoney !== undefined &&
                onAlreadySavedChange !== undefined && (
                  <AlreadySavedField
                    id="new-savings-goal-already-saved"
                    amount={alreadySaved}
                    disabled={isSubmitting}
                    error={alreadySavedError}
                    freeMoney={freeMoney}
                    onAmountChange={onAlreadySavedChange}
                  />
                )}
            </div>
            {submitError !== undefined && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {submitError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => {
                  onOpenChange(false);
                }}
              >
                {NEW_SAVINGS_GOAL_DIALOG_COPY.cancelButton}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {NEW_SAVINGS_GOAL_DIALOG_COPY.submitButton}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
