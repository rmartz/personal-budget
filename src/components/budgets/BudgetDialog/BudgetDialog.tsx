"use client";

import { useId, useState } from "react";

import {
  capFromText,
  capText,
} from "@/components/budgets/BudgetDialog/budget-cap-input";
import { BudgetCapField } from "@/components/budgets/BudgetDialog/BudgetCapField";
import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { BudgetOpeningNote } from "@/components/budgets/BudgetDialog/BudgetOpeningNote";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { capBelowMonthly } from "@/lib/budgets/budget-opening";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import type { BudgetInput } from "@/services/budgets";

export interface BudgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * The budget being edited; leave it out to create one. A stored budget
   * may lack a monthly amount (the converter's defensive default); the form
   * requires one before it saves.
   */
  budget?: Omit<BudgetInput, "monthlyAmount"> &
    Partial<Pick<BudgetInput, "monthlyAmount">>;
  onSubmit: (data: BudgetInput) => Promise<void>;
  /**
   * The budget's ledger, so the form warns, naming it, as a cap above its
   * cash cap is typed, as the goal dialogs do (#1062).
   */
  ledger?: CashCapLedger;
  /**
   * When creating: the ledger's free money a budget created now opens with
   * (`budgetOpeningFreeMoney`), so the form says what it will start with
   * before it is saved (#1068). Leave it out while the ledger is still
   * being read, and when editing.
   */
  freeMoney?: number;
}

/** Creates a budget, or edits one's name, monthly amount and cap (#759). */
export function BudgetDialog({
  open,
  onOpenChange,
  budget,
  onSubmit,
  ledger,
  freeMoney,
}: BudgetDialogProps) {
  const isEdit = budget !== undefined;
  const [name, setName] = useState(budget?.name ?? "");
  // Blank for no cap (#1082).
  const [amount, setAmount] = useState(capText(budget));
  const [monthly, setMonthly] = useState(
    budget?.monthlyAmount === undefined ? "" : String(budget.monthlyAmount),
  );
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [amountError, setAmountError] = useState<string | undefined>(undefined);
  const [monthlyError, setMonthlyError] = useState<string | undefined>(
    undefined,
  );
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const baseId = useId();

  const reset = () => {
    setName(budget?.name ?? "");
    setAmount(capText(budget));
    setMonthly(
      budget?.monthlyAmount === undefined ? "" : String(budget.monthlyAmount),
    );
    setNameError(undefined);
    setAmountError(undefined);
    setMonthlyError(undefined);
    setSubmitError(undefined);
  };

  // Each opening starts from the budget as it is now, so a change made
  // elsewhere since it last opened is never saved over.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) reset();
  }

  const handleOpenChange = (next: boolean) => {
    if (!next && isSubmitting) return;
    if (!next) reset();
    onOpenChange(next);
  };

  // What it will start with shows once the amounts are valid; a blank cap
  // is no cap (#1082).
  const enteredCap = capFromText(amount);
  const enteredMonthly = parseFloat(monthly);
  // Shown as soon as both amounts are entered, so the form is right first time.
  const capTooLow =
    enteredCap !== undefined &&
    enteredCap > 0 &&
    enteredMonthly > 0 &&
    capBelowMonthly({
      monthlyAmount: enteredMonthly,
      targetAmount: enteredCap,
    });
  const startingBudget =
    !isEdit &&
    !capTooLow &&
    freeMoney !== undefined &&
    (enteredCap === undefined || enteredCap > 0) &&
    enteredMonthly > 0
      ? {
          monthlyAmount: enteredMonthly,
          ...(enteredCap !== undefined ? { targetAmount: enteredCap } : {}),
        }
      : undefined;

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const trimmed = name.trim();
    const nameMissing = trimmed === "";
    const amountBad =
      enteredCap !== undefined && (isNaN(enteredCap) || enteredCap <= 0);
    const parsedMonthly = parseFloat(monthly);
    const monthlyMissing = monthly.trim() === "";
    const monthlyBad = isNaN(parsedMonthly) || parsedMonthly <= 0;
    setNameError(
      nameMissing
        ? FORM_ERRORS_COPY.requiredField({ field: COPY.nameLabel })
        : undefined,
    );
    setAmountError(amountBad ? COPY.amountInvalid : undefined);
    setMonthlyError(
      monthlyMissing
        ? FORM_ERRORS_COPY.requiredField({ field: COPY.monthlyField })
        : monthlyBad
          ? COPY.amountInvalid
          : undefined,
    );
    if (nameMissing || amountBad || monthlyBad || capTooLow) return;
    setSubmitError(undefined);
    setIsSubmitting(true);
    try {
      await onSubmit({
        monthlyAmount: parsedMonthly,
        name: trimmed,
        ...(enteredCap !== undefined ? { targetAmount: enteredCap } : {}),
      });
      if (!isEdit) reset();
      onOpenChange(false);
    } catch {
      setSubmitError(COPY.submitError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? COPY.editTitle : COPY.newTitle}</DialogTitle>
          {!isEdit && (
            <DialogDescription>{COPY.newDescription}</DialogDescription>
          )}
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4 py-2"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
        >
          <GoalFormField
            id={`${baseId}-name`}
            label={COPY.nameLabel}
            error={nameError}
            value={name}
            placeholder={COPY.namePlaceholder}
            onValueChange={(value) => {
              setName(value);
              setNameError(undefined);
            }}
          />
          <GoalFormField
            id={`${baseId}-monthly`}
            label={COPY.monthlyLabel}
            error={monthlyError}
            currency
            value={monthly}
            onValueChange={(value) => {
              setMonthly(value);
              setMonthlyError(undefined);
            }}
          />
          <BudgetCapField
            id={`${baseId}-amount`}
            error={
              amountError ?? (capTooLow ? COPY.capBelowMonthly : undefined)
            }
            ledger={ledger}
            monthlyAmount={enteredMonthly}
            value={amount}
            onValueChange={(value) => {
              setAmount(value);
              setAmountError(undefined);
            }}
          />
          {startingBudget !== undefined && freeMoney !== undefined && (
            <BudgetOpeningNote budget={startingBudget} freeMoney={freeMoney} />
          )}
          {submitError !== undefined && (
            <p role="alert" className="text-xs text-destructive">
              {submitError}
            </p>
          )}
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => {
                handleOpenChange(false);
              }}
            >
              {COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? COPY.savingButton
                : isEdit
                  ? COPY.saveButton
                  : COPY.createButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
