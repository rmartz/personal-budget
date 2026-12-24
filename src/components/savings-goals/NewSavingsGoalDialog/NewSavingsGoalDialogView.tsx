"use client";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { AlreadySavedField } from "@/components/savings-goals/AlreadySavedField";
import {
  GoalLedgerField,
  type GoalLedgerOption,
} from "@/components/savings-goals/GoalLedgerField";
import { NEW_SAVINGS_GOAL_DIALOG_COPY } from "@/components/savings-goals/NewSavingsGoalDialog/NewSavingsGoalDialog.copy";
import {
  type CashCapLedger,
  TargetCashCapWarning,
} from "@/components/savings-goals/TargetCashCapWarning";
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

/**
 * The ledger a new goal goes in, picked in the dialog when it is opened away
 * from a ledger, as on the Goals page (#1115). The ledger and free money the
 * dialog is given are then the picked ledger's.
 */
export interface NewGoalLedgerPicker {
  ledgerId: string;
  ledgers: GoalLedgerOption[];
  onLedgerChange: (ledgerId: string) => void;
}

export interface NewSavingsGoalDialogViewProps {
  /** Leave out to keep the goal in the ledger the dialog was opened from. */
  ledgerPicker?: NewGoalLedgerPicker;
  /** "Already saved" (#849), shown when `freeMoney` is known. */
  alreadySaved?: number;
  alreadySavedError?: string;
  /**
   * The ledger's free money a goal created now would start from; leave out
   * to offer no "Already saved".
   */
  freeMoney?: number;
  onAlreadySavedChange?: (amount: number | undefined) => void;
  /**
   * The goal's ledger: a target typed above its cash cap shows a warning that
   * names it.
   */
  ledger?: CashCapLedger;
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
  ledgerPicker,
  alreadySaved,
  alreadySavedError,
  freeMoney,
  onAlreadySavedChange,
  ledger,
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
              {ledgerPicker !== undefined && (
                <GoalLedgerField
                  ledgers={ledgerPicker.ledgers}
                  // A new goal isn't moving out of a ledger, so no move warning.
                  currentLedgerId={ledgerPicker.ledgerId}
                  value={ledgerPicker.ledgerId}
                  onChange={ledgerPicker.onLedgerChange}
                />
              )}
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
                <CurrencyInput
                  id="new-savings-goal-target-amount"
                  nonNegative
                  amount={amountFromText(targetAmount)}
                  onAmountChange={(next) => {
                    onTargetAmountChange(textFromAmount(next));
                  }}
                  aria-invalid={targetAmountError !== undefined}
                  aria-describedby={
                    targetAmountError !== undefined
                      ? `new-savings-goal-target-amount-error ${CASH_CAP_WARNING_ID}`
                      : CASH_CAP_WARNING_ID
                  }
                />
                <NoteSlot>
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
                    className="text-sm"
                    id={CASH_CAP_WARNING_ID}
                    ledger={ledger}
                    targetAmount={targetAmount}
                  />
                </NoteSlot>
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
