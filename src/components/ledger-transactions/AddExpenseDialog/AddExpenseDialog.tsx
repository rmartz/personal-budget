"use client";

import { useId, useState } from "react";

import {
  amountFromText,
  CurrencyInput,
  textFromAmount,
} from "@/components/currency-input";
import { ADD_EXPENSE_DIALOG_COPY } from "@/components/ledger-transactions/AddExpenseDialog/AddExpenseDialog.copy";
import {
  GoalPickerField,
  type GoalPickerOption,
  goalPickerOptionsOf,
  isGoalChoiceValid,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type CalendarDay, todayCalendarDay } from "@/lib/calendar-day";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

export interface AddExpenseInput {
  /** The budget it was spent from, if any. */
  budgetId?: string;
  date: CalendarDay;
  amount: number;
  description: string;
}

export interface AddExpenseDialogProps {
  open: boolean;
  onSubmit: (data: AddExpenseInput) => Promise<void>;
  onClose: () => void;
  isSubmitting: boolean;
  /** The ledger's open budgets: with any, the expense can name one. */
  budgets?: GoalPickerOption[];
}

export function AddExpenseDialog({
  open,
  onSubmit,
  onClose,
  isSubmitting,
  budgets = [],
}: AddExpenseDialogProps) {
  const [date, setDate] = useState(todayCalendarDay);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [budgetId, setBudgetId] = useState("");
  const [dateError, setDateError] = useState<string | undefined>(undefined);
  const [amountError, setAmountError] = useState<string | undefined>(undefined);
  const [descriptionError, setDescriptionError] = useState<string | undefined>(
    undefined,
  );
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);

  const baseId = useId();
  const dateInputId = `${baseId}-date`;
  const dateErrorId = `${baseId}-date-error`;
  const amountInputId = `${baseId}-amount`;
  const amountErrorId = `${baseId}-amount-error`;
  const descriptionInputId = `${baseId}-description`;
  const descriptionErrorId = `${baseId}-description-error`;

  const handleClose = () => {
    setDate(todayCalendarDay());
    setAmount("");
    setDescription("");
    setBudgetId("");
    setDateError(undefined);
    setAmountError(undefined);
    setDescriptionError(undefined);
    setSubmitError(undefined);
    onClose();
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(undefined);

    let valid = true;

    if (date.trim().length === 0) {
      setDateError(
        FORM_ERRORS_COPY.requiredField({
          field: ADD_EXPENSE_DIALOG_COPY.dateLabel,
        }),
      );
      valid = false;
    }

    if (amount.trim().length === 0) {
      setAmountError(
        FORM_ERRORS_COPY.requiredField({
          field: ADD_EXPENSE_DIALOG_COPY.amountLabel,
        }),
      );
      valid = false;
    } else {
      const parsed = parseFloat(amount);
      if (isNaN(parsed) || parsed <= 0) {
        setAmountError(ADD_EXPENSE_DIALOG_COPY.amountInvalidError);
        valid = false;
      }
    }

    if (description.trim().length === 0) {
      setDescriptionError(
        FORM_ERRORS_COPY.requiredField({
          field: ADD_EXPENSE_DIALOG_COPY.descriptionLabel,
        }),
      );
      valid = false;
    }

    // The budget field already says why.
    // A budget deleted while the dialog was open shows as None.
    const pickedBudgetId = offeredGoalChoice(
      goalPickerOptionsOf(budgets, ["budget"]),
      budgetId,
    );
    if (
      !isGoalChoiceValid(budgets, pickedBudgetId, date, {
        checksStartDay: true,
      })
    ) {
      valid = false;
    }

    if (!valid) {
      return;
    }

    try {
      await onSubmit({
        date,
        amount: parseFloat(amount),
        description: description.trim(),
        ...(pickedBudgetId !== "" ? { budgetId: pickedBudgetId } : {}),
      });
      handleClose();
    } catch {
      setSubmitError(ADD_EXPENSE_DIALOG_COPY.submitError);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen: boolean) => {
        if (!isOpen && isSubmitting) return;
        if (!isOpen) handleClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ADD_EXPENSE_DIALOG_COPY.title}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          noValidate
        >
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={dateInputId}>
                {ADD_EXPENSE_DIALOG_COPY.dateLabel}
              </Label>
              <Input
                id={dateInputId}
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setDateError(undefined);
                }}
                aria-invalid={dateError !== undefined}
                aria-describedby={dateError ? dateErrorId : undefined}
              />
              {dateError !== undefined && (
                <p
                  id={dateErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {dateError}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={amountInputId}>
                {ADD_EXPENSE_DIALOG_COPY.amountLabel}
              </Label>
              <CurrencyInput
                id={amountInputId}
                nonNegative
                amount={amountFromText(amount)}
                onAmountChange={(next) => {
                  setAmount(textFromAmount(next));
                  setAmountError(undefined);
                }}
                aria-invalid={amountError !== undefined}
                aria-describedby={amountError ? amountErrorId : undefined}
              />
              {amountError !== undefined && (
                <p
                  id={amountErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {amountError}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={descriptionInputId}>
                {ADD_EXPENSE_DIALOG_COPY.descriptionLabel}
              </Label>
              <Input
                id={descriptionInputId}
                type="text"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setDescriptionError(undefined);
                }}
                placeholder={ADD_EXPENSE_DIALOG_COPY.descriptionPlaceholder}
                aria-invalid={descriptionError !== undefined}
                aria-describedby={
                  descriptionError ? descriptionErrorId : undefined
                }
              />
              {descriptionError !== undefined && (
                <p
                  id={descriptionErrorId}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {descriptionError}
                </p>
              )}
            </div>
            {budgets.length > 0 && (
              <GoalPickerField
                label={ADD_EXPENSE_DIALOG_COPY.budgetLabel}
                options={budgets}
                kinds={["budget"]}
                checksStartDay
                value={budgetId}
                onChange={setBudgetId}
                date={date}
              />
            )}
            {submitError !== undefined && (
              <p role="alert" className="text-xs text-destructive">
                {submitError}
              </p>
            )}
          </div>
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              {ADD_EXPENSE_DIALOG_COPY.cancelButton}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? ADD_EXPENSE_DIALOG_COPY.submittingButton
                : ADD_EXPENSE_DIALOG_COPY.submitButton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
