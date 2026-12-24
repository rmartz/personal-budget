"use client";

import { useId, useState } from "react";

import { ADD_EXPENSE_DIALOG_COPY } from "@/components/ledger-transactions/AddExpenseDialog/AddExpenseDialog.copy";
import { expenseFieldErrors } from "@/components/ledger-transactions/AddExpenseDialog/expense-field-errors";
import {
  GoalPickerField,
  type GoalPickerOption,
  goalPickerOptionsOf,
  isGoalChoiceValid,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import { NoteSlot } from "@/components/note-slot/NoteSlot";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { SpendOutcomeNote } from "@/components/spend-outcome/SpendOutcomeNote";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { type CalendarDay, todayCalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth } from "@/lib/dates";
import {
  type SpendLedger,
  spendNeedsNote,
  spendOutcome,
} from "@/lib/ledgers/spend-outcome";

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
  /** The Ledger's name, so the title says where the expense goes (#1208). */
  ledgerName?: string;
  /** The ledger's open budgets: with any, the expense can name one. */
  budgets?: GoalPickerOption[];
  /**
   * The ledger, so the form says what a spend does past its cash before it
   * is saved. Leave it out while it isn't read whole.
   */
  ledgerSpend?: SpendLedger;
  /**
   * What each budget has available in `month` (`YYYY-MM`, the current one),
   * keyed by its id, so the form says when a spend in that month takes one
   * over.
   */
  budgetAvailable?: { amounts: Record<string, number>; month: string };
}

export function AddExpenseDialog({
  open,
  onSubmit,
  onClose,
  isSubmitting,
  ledgerName,
  budgets = [],
  ledgerSpend,
  budgetAvailable,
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
  const amountInputId = `${baseId}-amount`;
  const descriptionInputId = `${baseId}-description`;
  const spendNoteId = `${baseId}-spend-note`;

  // What the spend does past what the Ledger and its Budget hold, said
  // before it is saved, as the Goal purchase form does (#1217).
  // A budget deleted while the dialog was open shows as None.
  const pickedBudgetId = offeredGoalChoice(
    goalPickerOptionsOf(budgets, ["budget"]),
    budgetId,
  );
  const pickedBudget = budgets.find((budget) => budget.id === pickedBudgetId);
  // Only a spend in the month the budget figures are for is checked
  // against them.
  const outcome = spendOutcome({
    amount: parseFloat(amount),
    budgetAvailable:
      pickedBudget === undefined ||
      calendarDayMonth(date) !== budgetAvailable?.month
        ? undefined
        : budgetAvailable.amounts[pickedBudget.id],
    date,
    ledger: ledgerSpend,
  });
  const showsSpendNote = spendNeedsNote(outcome);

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

    const errors = expenseFieldErrors({ amount, date, description });
    setDateError(errors.date);
    setAmountError(errors.amount);
    setDescriptionError(errors.description);
    // The budget field already says why it is invalid.
    const valid =
      Object.values(errors).every((error) => error === undefined) &&
      isGoalChoiceValid(budgets, pickedBudgetId, date, {
        checksStartDay: true,
      });
    if (!valid) return;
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
      <DialogContent
        // The date already reads today, so the amount is what is typed first
        // (#1208). Opened from page state rather than a Dialog.Trigger, the
        // dialog never learns it was opened by touch, so this applies on
        // phones as well.
        initialFocus={() => document.getElementById(amountInputId)}
      >
        <DialogHeader>
          {/* A long Ledger name breaks rather than widening the dialog. */}
          <DialogTitle className="wrap-anywhere">
            {ledgerName === undefined
              ? ADD_EXPENSE_DIALOG_COPY.title
              : ADD_EXPENSE_DIALOG_COPY.titleInLedger({ ledgerName })}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          noValidate
        >
          <div className="flex flex-col gap-4 py-2">
            <GoalFormField
              id={dateInputId}
              label={ADD_EXPENSE_DIALOG_COPY.dateLabel}
              type="date"
              value={date}
              error={dateError}
              onValueChange={(value) => {
                setDate(value);
                setDateError(undefined);
              }}
            />
            <GoalFormField
              id={amountInputId}
              label={ADD_EXPENSE_DIALOG_COPY.amountLabel}
              currency
              value={amount}
              error={amountError}
              aria-describedby={showsSpendNote ? spendNoteId : undefined}
              onValueChange={(value) => {
                setAmount(value);
                setAmountError(undefined);
              }}
            />
            <GoalFormField
              id={descriptionInputId}
              label={ADD_EXPENSE_DIALOG_COPY.descriptionLabel}
              type="text"
              value={description}
              error={descriptionError}
              placeholder={ADD_EXPENSE_DIALOG_COPY.descriptionPlaceholder}
              onValueChange={(value) => {
                setDescription(value);
                setDescriptionError(undefined);
              }}
            />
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
            {/* After the fields it is about, so a note never moves them. */}
            <NoteSlot>
              {showsSpendNote && (
                <SpendOutcomeNote
                  id={spendNoteId}
                  outcome={outcome}
                  budgetName={pickedBudget?.name}
                />
              )}
              {submitError !== undefined && (
                <p role="alert" className="text-xs text-destructive">
                  {submitError}
                </p>
              )}
            </NoteSlot>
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
