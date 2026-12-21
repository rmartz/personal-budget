"use client";

import { EDIT_TRANSACTION_DIALOG_COPY } from "@/components/ledger-transactions/EditTransactionDialog/EditTransactionDialog.copy";
import {
  GOAL_PICKER_FIELD_COPY,
  GoalPickerField,
  type GoalPickerOption,
} from "@/components/ledger-transactions/GoalPickerField";
import type { CalendarDay } from "@/lib/calendar-day";

interface EditTransactionLinkFieldProps {
  /** An expense's budgets; with any, "From Budget" shows. */
  budgets: GoalPickerOption[];
  budgetId: string;
  onBudgetChange: (id: string) => void;
  /** A deposit's goals; with any, and no budgets, "For" shows. */
  goals: GoalPickerOption[];
  goalId: string;
  onGoalChange: (id: string) => void;
  /** Why the goal can't change (#991); with it, "For" is read-only. */
  goalHint?: string;
  date: CalendarDay;
}

/**
 * The record an edited transaction names: the budget an expense was spent
 * from (#759), or the goal a deposit is for (#981). Nothing for the rest.
 */
export function EditTransactionLinkField({
  budgets,
  budgetId,
  onBudgetChange,
  goals,
  goalId,
  onGoalChange,
  goalHint,
  date,
}: EditTransactionLinkFieldProps) {
  return budgets.length > 0 ? (
    <GoalPickerField
      label={EDIT_TRANSACTION_DIALOG_COPY.budgetLabel}
      options={budgets}
      kinds={["budget"]}
      checksStartDay
      value={budgetId}
      onChange={onBudgetChange}
      date={date}
    />
  ) : (
    goals.length > 0 && (
      <GoalPickerField
        label={EDIT_TRANSACTION_DIALOG_COPY.goalLabel}
        noneLabel={GOAL_PICKER_FIELD_COPY.allGoals}
        options={goals}
        kinds={["goal"]}
        value={goalId}
        onChange={onGoalChange}
        disabled={goalHint !== undefined}
        hint={goalHint}
        date={date}
      />
    )
  );
}
