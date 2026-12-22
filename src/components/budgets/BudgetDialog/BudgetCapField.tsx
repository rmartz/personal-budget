"use client";

import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { TargetCashCapWarning } from "@/components/savings-goals/TargetCashCapWarning";

export interface BudgetCapFieldProps {
  id: string;
  /** The cap as typed: blank for no cap (#1082). */
  value: string;
  error: string | undefined;
  /** The ledger's cash cap: a cap typed above it shows a warning (#1062). */
  cashCap?: number;
  onValueChange: (value: string) => void;
}

/** The budget dialog's optional Cap, with help text saying blank means none. */
export function BudgetCapField({
  id,
  value,
  error,
  cashCap,
  onValueChange,
}: BudgetCapFieldProps) {
  const hintId = `${id}-hint`;
  const cashCapId = `${id}-cash-cap`;
  return (
    <GoalFormField
      id={id}
      label={COPY.amountLabel}
      optional
      currency
      aria-describedby={`${hintId} ${cashCapId}`}
      note={
        <>
          <p id={hintId} className="text-xs text-muted-foreground">
            {COPY.capHint}
          </p>
          <TargetCashCapWarning
            cashCap={cashCap}
            id={cashCapId}
            targetAmount={value}
          />
        </>
      }
      error={error}
      value={value}
      onValueChange={onValueChange}
    />
  );
}
