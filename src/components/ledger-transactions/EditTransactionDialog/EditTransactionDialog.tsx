"use client";

import { useState } from "react";

import { editEarmarkOf } from "@/components/ledger-transactions/EditTransactionDialog/edit-earmark";
import { EDIT_TRANSACTION_DIALOG_COPY } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialog.copy";
import { EditTransactionDialogView } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialogView";
import { EditTransactionLinkField } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionLinkField";
import {
  type GoalPickerOption,
  goalPickerOptionsOf,
  isGoalChoiceValid,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import { type CalendarDay, isCalendarDay } from "@/lib/calendar-day";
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
  /**
   * What a blank description saves as, for a deposit (#1015); it is shown as
   * the placeholder. Without it the description is required.
   */
  defaultDescription?: string;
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
  defaultDescription,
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

  const {
    shownGoalId,
    earmarkEdit,
    goalHint,
    dateError: lockDateError,
  } = editEarmarkOf({
    goals,
    goalId,
    initialDate,
    date,
    initialGoalId,
    frozenThrough: earmarksFrozenThrough,
  });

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
    } else if (lockDateError !== undefined) {
      setDateError(lockDateError);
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

    if (description.trim().length === 0 && defaultDescription === undefined) {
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

    try {
      await onSubmit({
        date,
        amount: parsedAmount,
        description: description.trim() || (defaultDescription ?? ""),
        notes: notes.trim(),
        ...(offersBudgets
          ? { budgetId: pickedBudgetId === "" ? null : pickedBudgetId }
          : {}),
        ...earmarkEdit,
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
      descriptionPlaceholder={defaultDescription}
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
          goalHint={goalHint}
          date={date}
        />
      }
    />
  );
}
