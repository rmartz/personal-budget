"use client";

import { useState } from "react";

import {
  GOAL_PICKER_FIELD_COPY,
  GoalPickerField,
  type GoalPickerOption,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import { OneOffDepositField } from "@/components/ledger-transactions/OneOffDepositField";
import { ADD_DEPOSIT_DIALOG_COPY } from "@/components/ledgers/AddDepositDialog/AddDepositDialog.copy";
import { AddDepositDialogView } from "@/components/ledgers/AddDepositDialog/AddDepositDialogView";
import { depositOverflowNote } from "@/components/ledgers/AddDepositDialog/deposit-overflow-note";
import {
  type CalendarDay,
  formatCalendarDay,
  isCalendarDay,
  todayCalendarDay,
} from "@/lib/calendar-day";
import { isEarmarkFrozenOn } from "@/lib/earmarks/earmark-lock";
import type { NewBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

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
  /** The Ledger's name, for the title (#1208). */
  ledgerName?: string;
  /**
   * The ledger's open goals, by priority (#981). With any, the dialog asks
   * which goal the deposit is for; by default it is for all of them.
   */
  goals?: DepositGoalOption[];
  /**
   * The ledger's latest move out (`latestMoveOut`, #991): a deposit dated
   * then or earlier is for all goals, and the "For" field says why.
   */
  earmarksFrozenThrough?: CalendarDay;
  /**
   * The goal the deposit starts out for, as a goal's Fund action opens it;
   * by default it is for all goals.
   */
  initialGoalId?: string;
}

export function AddDepositDialog({
  open,
  onSubmit,
  onOpenChange,
  isSubmitting,
  ledgerName,
  goals = [],
  earmarksFrozenThrough,
  initialGoalId = "",
}: AddDepositDialogProps) {
  const [date, setDate] = useState(todayCalendarDay);
  const [goalId, setGoalId] = useState(initialGoalId);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [oneOff, setOneOff] = useState(false);
  const [dateError, setDateError] = useState<string | undefined>(undefined);
  const [amountError, setAmountError] = useState<string | undefined>(undefined);
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);

  const frozen =
    isCalendarDay(date) && isEarmarkFrozenOn(date, earmarksFrozenThrough);
  // Backdated on or before a move out, the deposit is for all goals.
  const shownGoalId = frozen ? "" : offeredGoalChoice(goals, goalId);
  // An earmark is already left out of projections (#849), so a deposit for
  // one goal is never also one-off.
  const offersOneOff = shownGoalId === "";

  const handleClose = () => {
    setDate(todayCalendarDay());
    setAmount("");
    setDescription("");
    setGoalId(initialGoalId);
    setOneOff(false);
    setDateError(undefined);
    setAmountError(undefined);
    setSubmitError(undefined);
    onOpenChange(false);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setSubmitError(undefined);

    let valid = true;

    if (date.trim().length === 0) {
      setDateError(
        FORM_ERRORS_COPY.requiredField({
          field: ADD_DEPOSIT_DIALOG_COPY.dateLabel,
        }),
      );
      valid = false;
    }

    const parsedAmount = parseFloat(amount);
    if (amount.trim().length === 0) {
      setAmountError(
        FORM_ERRORS_COPY.requiredField({
          field: ADD_DEPOSIT_DIALOG_COPY.amountLabel,
        }),
      );
      valid = false;
    } else if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setAmountError(ADD_DEPOSIT_DIALOG_COPY.amountInvalidError);
      valid = false;
    }

    if (!valid) {
      return;
    }

    // A goal closed or deleted while the dialog was open shows as "All
    // goals", so the deposit is saved for all of them.
    const forGoalId = shownGoalId;
    try {
      await onSubmit({
        date,
        amount: parsedAmount,
        // Left blank, a deposit is called "Deposit" (#1015).
        description:
          description.trim() || ADD_DEPOSIT_DIALOG_COPY.defaultDescription,
        ...(forGoalId !== "" ? { goalId: forGoalId } : {}),
        ...(offersOneOff && oneOff ? { kind: "oneOff" as const } : {}),
      });
      handleClose();
    } catch {
      setSubmitError(ADD_DEPOSIT_DIALOG_COPY.submitError);
    }
  };

  const overflowNote = depositOverflowNote(
    goals.find((goal) => goal.id === shownGoalId),
    parseFloat(amount),
  );

  return (
    <AddDepositDialogView
      open={open}
      onClose={handleClose}
      isSubmitting={isSubmitting}
      ledgerName={ledgerName}
      date={date}
      onDateChange={(next) => {
        setDate(next);
        setDateError(undefined);
      }}
      dateError={dateError}
      amount={amount}
      onAmountChange={(value) => {
        setAmount(value);
        setAmountError(undefined);
      }}
      description={description}
      onDescriptionChange={setDescription}
      amountError={amountError}
      submitError={submitError}
      onSubmit={() => void handleSubmit()}
      oneOffField={
        offersOneOff && (
          <OneOffDepositField checked={oneOff} onCheckedChange={setOneOff} />
        )
      }
      goalField={
        goals.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <GoalPickerField
              label={ADD_DEPOSIT_DIALOG_COPY.goalLabel}
              noneLabel={GOAL_PICKER_FIELD_COPY.allGoals}
              options={goals}
              kinds={["goal"]}
              value={shownGoalId}
              onChange={(value) => {
                setGoalId(value);
                // Choosing a goal clears the mark.
                if (value !== "") setOneOff(false);
              }}
              date={date}
              disabled={frozen}
              hint={
                frozen && earmarksFrozenThrough !== undefined
                  ? GOAL_PICKER_FIELD_COPY.earmarkFrozenHint(
                      formatCalendarDay(earmarksFrozenThrough),
                    )
                  : undefined
              }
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
