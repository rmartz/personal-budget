"use client";

import { useId, useState } from "react";

import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
}

/** Creates a budget, or edits one's name, monthly amount and cap (#759). */
export function BudgetDialog({
  open,
  onOpenChange,
  budget,
  onSubmit,
}: BudgetDialogProps) {
  const isEdit = budget !== undefined;
  const [name, setName] = useState(budget?.name ?? "");
  const [amount, setAmount] = useState(
    budget === undefined ? "" : String(budget.targetAmount),
  );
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
    setAmount(budget === undefined ? "" : String(budget.targetAmount));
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

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const trimmed = name.trim();
    const parsed = parseFloat(amount);
    const nameMissing = trimmed === "";
    const amountBad = isNaN(parsed) || parsed <= 0;
    const parsedMonthly = parseFloat(monthly);
    const monthlyBad = isNaN(parsedMonthly) || parsedMonthly <= 0;
    setNameError(nameMissing ? COPY.nameRequired : undefined);
    setAmountError(amountBad ? COPY.amountInvalid : undefined);
    setMonthlyError(monthlyBad ? COPY.amountInvalid : undefined);
    if (nameMissing || amountBad || monthlyBad) return;
    setSubmitError(undefined);
    setIsSubmitting(true);
    try {
      await onSubmit({
        monthlyAmount: parsedMonthly,
        name: trimmed,
        targetAmount: parsed,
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
            type="number"
            min="0.01"
            step="0.01"
            value={monthly}
            placeholder={COPY.amountPlaceholder}
            onValueChange={(value) => {
              setMonthly(value);
              setMonthlyError(undefined);
            }}
          />
          <GoalFormField
            id={`${baseId}-amount`}
            label={COPY.amountLabel}
            error={amountError}
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            placeholder={COPY.amountPlaceholder}
            onValueChange={(value) => {
              setAmount(value);
              setAmountError(undefined);
            }}
          />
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
