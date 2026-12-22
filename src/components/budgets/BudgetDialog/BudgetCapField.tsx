"use client";

import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import {
  type CashCapLedger,
  TargetCashCapWarning,
} from "@/components/savings-goals/TargetCashCapWarning";

export interface BudgetCapFieldProps {
  id: string;
  /** The cap as typed: blank for no cap (#1082). */
  value: string;
  error: string | undefined;
  /**
   * The budget's ledger: a cap typed above its cash cap shows a warning that
   * names it (#1062).
   */
  ledger?: CashCapLedger;
  onValueChange: (value: string) => void;
}

/**
 * The budget dialog's optional carryover cap (#1156), with help text saying
 * what it limits and that blank means none.
 */
export function BudgetCapField({
  id,
  value,
  error,
  ledger,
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
            id={cashCapId}
            ledger={ledger}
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
