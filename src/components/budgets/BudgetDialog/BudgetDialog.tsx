"use client";

import { useId, useState } from "react";

import {
  amountForRepeat,
  type BudgetForm,
  type BudgetFormErrors,
  budgetFormErrors,
  budgetFormOf,
  budgetInputOf,
  type EditedBudget,
  formAmount,
  isCapValid,
} from "@/components/budgets/BudgetDialog/budget-form";
import {
  amountChange,
  isCapLowered,
} from "@/components/budgets/BudgetDialog/budget-form-changes";
import { BudgetCapField } from "@/components/budgets/BudgetDialog/BudgetCapField";
import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { BudgetOpeningNote } from "@/components/budgets/BudgetDialog/BudgetOpeningNote";
import { BudgetRepeatFields } from "@/components/budgets/BudgetDialog/BudgetRepeatFields";
import { BudgetStartFields } from "@/components/budgets/BudgetDialog/BudgetStartFields";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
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
import { budgetRepeatOf } from "@/lib/budgets/budget-repeat";
import { todayCalendarDay } from "@/lib/dates";
import type { BudgetInput } from "@/services/budgets";

export interface BudgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The budget being edited; leave it out to create one. */
  budget?: EditedBudget;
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

/** Creates a budget, or edits one's name, amount, how often it repeats and cap (#759, #1307). */
export function BudgetDialog({
  open,
  onOpenChange,
  budget,
  onSubmit,
  ledger,
  freeMoney,
}: BudgetDialogProps) {
  const isEdit = budget !== undefined;
  // The day the dialog opened: its default start and its notes go by it.
  const [today, setToday] = useState(todayCalendarDay);
  const [form, setForm] = useState(() => budgetFormOf(budget, today));
  const [errors, setErrors] = useState<BudgetFormErrors>({});
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const baseId = useId();

  const reset = () => {
    const day = todayCalendarDay();
    setToday(day);
    setForm(budgetFormOf(budget, day));
    setErrors({});
    setSubmitError(undefined);
  };

  /** Changes fields, clearing the errors they had. */
  const change = (changed: Partial<BudgetForm>) => {
    setForm((current) => ({ ...current, ...changed }));
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([field]) => !(field in changed)),
      ),
    );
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
  const startingAmount =
    !isEdit && isCapValid(form) ? formAmount(form, today) : undefined;

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setErrors(budgetFormErrors(form, today));
    const input = budgetInputOf(form, today);
    if (input === undefined) return;
    setSubmitError(undefined);
    setIsSubmitting(true);
    try {
      await onSubmit(input);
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
            <DialogDescription>
              {form.repeat === "month"
                ? COPY.newDescription
                : COPY.newDescriptionFaster}
            </DialogDescription>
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
            error={errors.name}
            value={form.name}
            placeholder={COPY.namePlaceholder}
            onValueChange={(name) => {
              change({ name });
            }}
          />
          <BudgetRepeatFields
            idPrefix={baseId}
            form={form}
            isChanged={
              isEdit && form.repeat !== (budgetRepeatOf(budget.cadence) ?? "")
            }
            amountChange={amountChange(budget, form, today)}
            amountError={errors.amount}
            onRepeatChange={(repeat) => {
              // The start goes back too, so one refused for another choice
              // doesn't stay, or hold Advanced open with nothing wrong in it.
              const { firstDay, secondDay, startOn, weekday } = budgetFormOf(
                budget,
                today,
              );
              change({
                amount: amountForRepeat(budget, repeat),
                firstDay,
                repeat,
                secondDay,
                startOn,
                weekday,
              });
            }}
            onAmountChange={(amount) => {
              change({ amount });
            }}
          />
          <BudgetCapField
            id={`${baseId}-cap`}
            error={errors.cap}
            isLowered={isCapLowered(budget, form.cap)}
            ledger={ledger}
            value={form.cap}
            onValueChange={(cap) => {
              change({ cap });
            }}
          />
          {form.repeat !== "month" && (
            <BudgetStartFields
              // A new choice starts closed on its own default.
              key={form.repeat}
              idPrefix={baseId}
              form={form}
              errors={errors}
              today={today}
              onChange={change}
            />
          )}
          {/* Holds its space once shown, so the buttons below stay put as
              the note comes and goes (#1217). */}
          <NoteSlot>
            {startingAmount !== undefined && freeMoney !== undefined && (
              <BudgetOpeningNote
                amount={startingAmount}
                today={today}
                freeMoney={freeMoney}
              />
            )}
            {submitError !== undefined && (
              <p role="alert" className="text-xs text-destructive">
                {submitError}
              </p>
            )}
          </NoteSlot>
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
