"use client";

import { useState } from "react";

import { EDIT_TRANSACTION_DIALOG_COPY } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialog.copy";
import { EditTransactionDialogView } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialogView";
import { EditTransactionLinkField } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionLinkField";
import {
  GOAL_PICKER_FIELD_COPY,
  type GoalPickerOption,
  goalPickerOptionsOf,
  isGoalChoiceValid,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import {
  type CalendarDay,
  formatCalendarDay,
  isCalendarDay,
} from "@/lib/calendar-day";
import { isEarmarkFrozenOn } from "@/lib/earmarks/earmark-lock";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";

export type EditTransactionInput = Pick<
  BudgetLedgerTransaction,
  "date" | "amount" | "description"
> & {
  /** The expense's notes; blank removes them. */
  notes: string;
  /**
   * The budget it was spent from, `null` for none; absent when the dialog
   * offered no budget field.
   */
  budgetId?: string | null;
  /**
   * The goal a deposit is for, `null` for all goals; absent when the dialog
   * offered no goal field, or the user left it as it was.
   */
  earmarkGoalId?: string | null;
};

export interface EditTransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: EditTransactionInput) => Promise<void>;
  isSubmitting: boolean;
  /** The transaction's calendar day, as `YYYY-MM-DD`. */
  initialDate: CalendarDay;
  initialAmount: number;
  initialDescription: string;
  initialNotes?: string;
  /**
   * The budgets the expense can be spent from. With any, the dialog offers
   * them; leave it out for a deposit, a goal purchase or a transfer.
   */
  budgets?: GoalPickerOption[];
  /** The budget it was spent from, if any. */
  initialBudgetId?: string;
  /**
   * The goals a deposit can be for (#981), its own goal among them even once
   * closed. With any, the dialog offers them; leave it out for an expense.
   */
  goals?: GoalPickerOption[];
  /** The goal the deposit is for, if any. */
  initialGoalId?: string;
  /**
   * The ledger's latest move out (`latestMoveOut`, #991). A deposit dated
   * then or earlier keeps what it is for, and an earmarked one can't be
   * re-dated there.
   */
  earmarksFrozenThrough?: CalendarDay;
}

export function EditTransactionDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  initialDate,
  initialAmount,
  initialDescription,
  initialNotes = "",
  budgets = [],
  initialBudgetId = "",
  goals = [],
  initialGoalId = "",
  earmarksFrozenThrough,
}: EditTransactionDialogProps) {
  const [date, setDate] = useState(initialDate);
  const [amount, setAmount] = useState(() => String(initialAmount));
  const [description, setDescription] = useState(initialDescription);
  const [notes, setNotes] = useState(initialNotes);
  const [budgetId, setBudgetId] = useState(initialBudgetId);
  const [goalId, setGoalId] = useState(initialGoalId);
  const [dateError, setDateError] = useState<string | undefined>(undefined);
  const [amountError, setAmountError] = useState<string | undefined>(undefined);
  const [descriptionError, setDescriptionError] = useState<string | undefined>(
    undefined,
  );
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);

  const resetForm = () => {
    setDate(initialDate);
    setAmount(String(initialAmount));
    setDescription(initialDescription);
    setNotes(initialNotes);
    setBudgetId(initialBudgetId);
    setGoalId(initialGoalId);
    setDateError(undefined);
    setAmountError(undefined);
    setDescriptionError(undefined);
    setSubmitError(undefined);
  };

  // Reset local state when the dialog is reused for a different transaction
  // (initial* props change while the component stays mounted). Adjusting
  // state during render avoids an extra effect-driven render pass.
  const initialKey = `${initialDate}|${String(initialAmount)}|${initialDescription}|${initialNotes}|${initialBudgetId}|${initialGoalId}`;
  const [syncedInitialKey, setSyncedInitialKey] = useState(initialKey);
  if (initialKey !== syncedInitialKey) {
    setSyncedInitialKey(initialKey);
    resetForm();
  }

  // On or before the ledger's latest move out, whether as dated or as
  // re-dated, the deposit keeps what it is for.
  const goalLocked =
    isEarmarkFrozenOn(initialDate, earmarksFrozenThrough) ||
    (isCalendarDay(date) && isEarmarkFrozenOn(date, earmarksFrozenThrough));
  // A goal picked and then closed or deleted elsewhere falls back to the
  // goal the deposit had, so a save never drops an earmark the user didn't.
  const shownGoalId =
    !goalLocked && (goalId === "" || goals.some((goal) => goal.id === goalId))
      ? goalId
      : offeredGoalChoice(goals, initialGoalId);

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setSubmitError(undefined);

    let valid = true;

    if (date.trim().length === 0) {
      setDateError(EDIT_TRANSACTION_DIALOG_COPY.dateRequiredError);
      valid = false;
    } else if (!isCalendarDay(date)) {
      setDateError(EDIT_TRANSACTION_DIALOG_COPY.dateInvalidError);
      valid = false;
    } else if (
      earmarksFrozenThrough !== undefined &&
      initialGoalId !== "" &&
      date !== initialDate &&
      isEarmarkFrozenOn(date, earmarksFrozenThrough)
    ) {
      setDateError(
        EDIT_TRANSACTION_DIALOG_COPY.earmarkDateFrozenError(
          formatCalendarDay(earmarksFrozenThrough),
        ),
      );
      valid = false;
    }

    const parsedAmount = parseFloat(amount);
    if (amount.trim().length === 0) {
      setAmountError(EDIT_TRANSACTION_DIALOG_COPY.amountRequiredError);
      valid = false;
    } else if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setAmountError(EDIT_TRANSACTION_DIALOG_COPY.amountInvalidError);
      valid = false;
    }

    if (description.trim().length === 0) {
      setDescriptionError(
        EDIT_TRANSACTION_DIALOG_COPY.descriptionRequiredError,
      );
      valid = false;
    }

    // The budget field already says why.
    const offersBudgets = budgets.length > 0;
    const offered = goalPickerOptionsOf(budgets, ["budget"]);
    // A budget deleted while the dialog was open shows as None.
    const pickedBudgetId = offeredGoalChoice(offered, budgetId);
    if (
      offersBudgets &&
      !isGoalChoiceValid(offered, pickedBudgetId, date, {
        checksStartDay: true,
      })
    ) {
      valid = false;
    }

    if (!valid) {
      return;
    }

    // Written only when changed, so an earmark the user left alone stays as
    // stored, even one naming a goal that has since moved or closed.
    const pickedGoalId = shownGoalId;
    const changesGoal = goals.length > 0 && pickedGoalId !== initialGoalId;

    try {
      await onSubmit({
        date,
        amount: parsedAmount,
        description: description.trim(),
        notes: notes.trim(),
        ...(offersBudgets
          ? { budgetId: pickedBudgetId === "" ? null : pickedBudgetId }
          : {}),
        ...(changesGoal
          ? { earmarkGoalId: pickedGoalId === "" ? null : pickedGoalId }
          : {}),
      });
      handleClose();
    } catch {
      setSubmitError(EDIT_TRANSACTION_DIALOG_COPY.submitError);
    }
  };

  return (
    <EditTransactionDialogView
      open={open}
      onClose={handleClose}
      isSubmitting={isSubmitting}
      date={date}
      onDateChange={(value) => {
        setDate(value);
        setDateError(undefined);
      }}
      amount={amount}
      onAmountChange={(value) => {
        setAmount(value);
        setAmountError(undefined);
      }}
      description={description}
      onDescriptionChange={(value) => {
        setDescription(value);
        setDescriptionError(undefined);
      }}
      dateError={dateError}
      amountError={amountError}
      notes={notes}
      onNotesChange={setNotes}
      descriptionError={descriptionError}
      submitError={submitError}
      onSubmit={() => void handleSubmit()}
      linkField={
        <EditTransactionLinkField
          budgets={budgets}
          budgetId={budgetId}
          onBudgetChange={setBudgetId}
          goals={goals}
          goalId={shownGoalId}
          onGoalChange={setGoalId}
          goalHint={
            goalLocked && earmarksFrozenThrough !== undefined
              ? GOAL_PICKER_FIELD_COPY.earmarkFrozenHint(
                  formatCalendarDay(earmarksFrozenThrough),
                )
              : undefined
          }
          date={date}
        />
      }
    />
  );
}
