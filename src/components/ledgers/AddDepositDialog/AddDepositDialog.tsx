"use client";

import { useState } from "react";

import {
  GoalPickerField,
  type GoalPickerOption,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import { ADD_DEPOSIT_DIALOG_COPY } from "@/components/ledgers/AddDepositDialog/AddDepositDialog.copy";
import { AddDepositDialogView } from "@/components/ledgers/AddDepositDialog/AddDepositDialogView";
import { todayCalendarDay } from "@/lib/calendar-day";
import type { NewBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { formatCurrency } from "@/lib/formatters";

type DepositInput = Omit<NewBudgetLedgerTransaction, "type">;

/** An open goal a deposit can be for, with what it still needs. */
export interface DepositGoalOption extends GoalPickerOption {
  /** What the goal still needs to reach its target, 0 once it has. */
  leftToFund: number;
}

export interface AddDepositDialogProps {
  open: boolean;
  onSubmit: (data: DepositInput) => Promise<void>;
  onOpenChange: (open: boolean) => void;
  isSubmitting: boolean;
  /**
   * The ledger's open goals, by priority (#981). With any, the dialog asks
   * which goal the deposit is for; by default it is for all of them.
   */
  goals?: DepositGoalOption[];
}

/**
 * What the note under "For" says when the deposit is more than the goal
 * needs: the goal takes what it needs, and the rest is shared as any deposit
 * is. A neutral note, not a warning: nothing is lost.
 */
export function depositOverflowNote(
  goal: DepositGoalOption | undefined,
  amount: number,
): string | undefined {
  if (goal === undefined || !(amount > goal.leftToFund)) return undefined;
  return goal.leftToFund > 0
    ? ADD_DEPOSIT_DIALOG_COPY.overflowNote(
        goal.name,
        formatCurrency(goal.leftToFund),
        formatCurrency(amount - goal.leftToFund),
      )
    : ADD_DEPOSIT_DIALOG_COPY.fullyFundedNote(
        goal.name,
        formatCurrency(amount),
      );
}

export function AddDepositDialog({
  open,
  onSubmit,
  onOpenChange,
  isSubmitting,
  goals = [],
}: AddDepositDialogProps) {
  const [date, setDate] = useState(todayCalendarDay);
  const [goalId, setGoalId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [amountError, setAmountError] = useState<string | undefined>(undefined);
  const [descriptionError, setDescriptionError] = useState<string | undefined>(
    undefined,
  );
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);

  const handleClose = () => {
    setDate(todayCalendarDay());
    setAmount("");
    setDescription("");
    setGoalId("");
    setAmountError(undefined);
    setDescriptionError(undefined);
    setSubmitError(undefined);
    onOpenChange(false);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setSubmitError(undefined);

    let valid = true;

    const parsedAmount = parseFloat(amount);
    if (amount.trim().length === 0) {
      setAmountError(ADD_DEPOSIT_DIALOG_COPY.amountRequiredError);
      valid = false;
    } else if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setAmountError(ADD_DEPOSIT_DIALOG_COPY.amountInvalidError);
      valid = false;
    }

    if (description.trim().length === 0) {
      setDescriptionError(ADD_DEPOSIT_DIALOG_COPY.descriptionRequiredError);
      valid = false;
    }

    if (!valid) {
      return;
    }

    // A goal closed or deleted while the dialog was open shows as "All
    // goals", so the deposit is saved for all of them.
    const forGoalId = offeredGoalChoice(goals, goalId);
    try {
      await onSubmit({
        date,
        amount: parsedAmount,
        description: description.trim(),
        ...(forGoalId !== "" ? { goalId: forGoalId } : {}),
      });
      handleClose();
    } catch {
      setSubmitError(ADD_DEPOSIT_DIALOG_COPY.submitError);
    }
  };

  const overflowNote = depositOverflowNote(
    goals.find((goal) => goal.id === goalId),
    parseFloat(amount),
  );

  return (
    <AddDepositDialogView
      open={open}
      onClose={handleClose}
      isSubmitting={isSubmitting}
      date={date}
      onDateChange={setDate}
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
      amountError={amountError}
      descriptionError={descriptionError}
      submitError={submitError}
      onSubmit={() => void handleSubmit()}
      goalField={
        goals.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <GoalPickerField
              label={ADD_DEPOSIT_DIALOG_COPY.goalLabel}
              noneLabel={ADD_DEPOSIT_DIALOG_COPY.allGoalsOption}
              options={goals}
              kinds={["goal"]}
              value={offeredGoalChoice(goals, goalId)}
              onChange={setGoalId}
              date={date}
            />
            {overflowNote !== undefined && (
              <p className="text-xs text-muted-foreground">{overflowNote}</p>
            )}
          </div>
        )
      }
    />
  );
}
