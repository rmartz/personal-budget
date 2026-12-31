"use client";

import { useState } from "react";

import {
  type DepositChangeContext,
  editDepositOf,
} from "@/components/ledger-transactions/EditTransactionDialog/edit-deposit";
import { editEarmarkOf } from "@/components/ledger-transactions/EditTransactionDialog/edit-earmark";
import {
  editOneOffOf,
  type OneOffChoice,
} from "@/components/ledger-transactions/EditTransactionDialog/edit-one-off";
import { editSpendOf } from "@/components/ledger-transactions/EditTransactionDialog/edit-spend";
import type { EditTransactionInput } from "@/components/ledger-transactions/EditTransactionDialog/edit-transaction-input";
import { EDIT_TRANSACTION_DIALOG_COPY } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialog.copy";
import { EditTransactionDialogView } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialogView";
import { EditTransactionLinkField } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionLinkField";
import { editFieldErrors } from "@/components/ledger-transactions/EditTransactionDialog/validate-edit";
import type { ExpenseSpendContext } from "@/components/ledger-transactions/expense-spend";
import {
  type GoalPickerOption,
  goalPickerOptionsOf,
  isGoalChoiceValid,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import { OneOffDepositField } from "@/components/ledger-transactions/OneOffDepositField";
import type { CalendarDay } from "@/lib/calendar-day";

export interface EditTransactionDialogProps
  extends OneOffChoice, ExpenseSpendContext {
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
   * A Bill's payment whose amount edit its later payments follow
   * (`laterPaymentsFollow`): the dialog says so once the amount changes.
   */
  followsBillAmount?: boolean;
  /**
   * What a blank description saves as, for a deposit (#1015); it is shown as
   * the placeholder. Without it the description is required.
   */
  defaultDescription?: string;
  /**
   * The ledger a deposit's edit is checked against (#1264), to say when it
   * takes the cash below zero. Leave it out for anything but a deposit.
   */
  depositChange?: DepositChangeContext;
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
  followsBillAmount = false,
  defaultDescription,
  offersOneOff = false,
  initialOneOff = false,
  ledgerSpend,
  budgetAvailable,
  depositChange,
}: EditTransactionDialogProps) {
  const [date, setDate] = useState(initialDate);
  const [amount, setAmount] = useState(() => String(initialAmount));
  const [description, setDescription] = useState(initialDescription);
  const [notes, setNotes] = useState(initialNotes);
  const [budgetId, setBudgetId] = useState(initialBudgetId);
  const [goalId, setGoalId] = useState(initialGoalId);
  const [oneOff, setOneOff] = useState(initialOneOff);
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
    setOneOff(initialOneOff);
    setDateError(undefined);
    setAmountError(undefined);
    setDescriptionError(undefined);
    setSubmitError(undefined);
  };

  // Reset local state when the dialog is reused for a different transaction
  // (initial* props change while the component stays mounted). Adjusting
  // state during render avoids an extra effect-driven render pass.
  const initialKey = `${initialDate}|${String(initialAmount)}|${initialDescription}|${initialNotes}|${initialBudgetId}|${initialGoalId}|${String(initialOneOff)}`;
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
  const { showsOneOff, kindEdit } = editOneOffOf({
    offersOneOff,
    oneOff,
    initialOneOff,
    shownGoalId,
    initialGoalId,
    offersGoals: goals.length > 0,
  });

  // What an edited expense does past its Ledger's cash and its Budget
  // (#1250), as New Expense says it. It warns but never refuses the save.
  const spend = editSpendOf({
    amount,
    budgetAvailable,
    budgetId,
    budgets,
    date,
    initialAmount,
    initialBudgetId,
    initialDate,
    ledgerSpend,
  });
  // An edited deposit says when it takes the Ledger's cash below zero
  // (#1264), in the spend's words. It too never refuses the save.
  const depositOutcome = editDepositOf({
    amount,
    date,
    depositChange,
    initialAmount,
    initialDate,
  });

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setSubmitError(undefined);

    const errors = editFieldErrors({
      date,
      amount,
      description,
      defaultDescription,
      lockDateError,
    });
    // An error already shown stays until its field changes.
    if (errors.dateError !== undefined) setDateError(errors.dateError);
    if (errors.amountError !== undefined) setAmountError(errors.amountError);
    if (errors.descriptionError !== undefined)
      setDescriptionError(errors.descriptionError);

    const offersBudgets = budgets.length > 0;
    const offered = goalPickerOptionsOf(budgets, ["budget"]);
    // A budget deleted while the dialog was open shows as None.
    const pickedBudgetId = offeredGoalChoice(offered, budgetId);
    // The budget field already says why.
    const budgetInvalid =
      offersBudgets &&
      !isGoalChoiceValid(offered, pickedBudgetId, date, {
        checksStartDay: true,
      });
    if (Object.keys(errors).length > 0 || budgetInvalid) return;

    try {
      await onSubmit({
        date,
        amount: parseFloat(amount),
        description: description.trim() || (defaultDescription ?? ""),
        notes: notes.trim(),
        shownAmount: initialAmount,
        ...(offersBudgets
          ? { budgetId: pickedBudgetId === "" ? null : pickedBudgetId }
          : {}),
        ...earmarkEdit,
        ...kindEdit,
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
      billFollows={
        followsBillAmount &&
        parseFloat(amount) > 0 &&
        parseFloat(amount) !== initialAmount
      }
      descriptionError={descriptionError}
      descriptionPlaceholder={defaultDescription}
      descriptionOptional={defaultDescription !== undefined}
      submitError={submitError}
      spend={
        spend ??
        (depositOutcome === undefined ? undefined : { outcome: depositOutcome })
      }
      onSubmit={() => void handleSubmit()}
      oneOffField={
        showsOneOff && (
          <OneOffDepositField checked={oneOff} onCheckedChange={setOneOff} />
        )
      }
      linkField={
        <EditTransactionLinkField
          budgets={budgets}
          budgetId={budgetId}
          onBudgetChange={setBudgetId}
          goals={goals}
          goalId={shownGoalId}
          onGoalChange={(id) => {
            setGoalId(id);
            // Choosing a goal clears the mark (#849).
            if (id !== "") setOneOff(false);
          }}
          goalHint={goalHint}
          date={date}
        />
      }
    />
  );
}
