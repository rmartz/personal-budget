"use client";

import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";

export interface BudgetCapFieldProps {
  id: string;
  /** The cap as typed: blank for no cap (#1082). */
  value: string;
  error: string | undefined;
  onValueChange: (value: string) => void;
}

/** The budget dialog's optional Cap, with help text saying blank means none. */
export function BudgetCapField({
  id,
  value,
  error,
  onValueChange,
}: BudgetCapFieldProps) {
  const hintId = `${id}-hint`;
  return (
    <GoalFormField
      id={id}
      label={COPY.amountLabel}
      optional
      currency
      aria-describedby={hintId}
      note={
        <p id={hintId} className="text-xs text-muted-foreground">
          {COPY.capHint}
        </p>
      }
      error={error}
      value={value}
      onValueChange={onValueChange}
    />
  );
}
