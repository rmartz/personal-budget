"use client";

import { capFromText } from "@/components/budgets/BudgetDialog/budget-cap-input";
import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import {
  type CashCapLedger,
  TargetCashCapWarning,
} from "@/components/savings-goals/TargetCashCapWarning";
import { capBelowTwoMonths } from "@/lib/budgets/budget-opening";
import { formatCurrency } from "@/lib/formatters";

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
  /**
   * The monthly amount as entered: a cap typed below twice it shows a hint
   * that it can't hold a month ahead (#1156), never an error.
   */
  monthlyAmount?: number;
  onValueChange: (value: string) => void;
}

/**
 * The budget dialog's optional Cap, with help text saying blank means none,
 * and a hint when it's too small to hold a month ahead (#1156).
 */
export function BudgetCapField({
  id,
  value,
  error,
  ledger,
  monthlyAmount,
  onValueChange,
}: BudgetCapFieldProps) {
  const hintId = `${id}-hint`;
  const cashCapId = `${id}-cash-cap`;
  const twoMonthsId = `${id}-two-months`;
  const cap = capFromText(value);
  const showTwoMonths =
    error === undefined &&
    monthlyAmount !== undefined &&
    monthlyAmount > 0 &&
    cap !== undefined &&
    cap > 0 &&
    capBelowTwoMonths({ monthlyAmount, targetAmount: cap });
  return (
    <GoalFormField
      id={id}
      label={COPY.amountLabel}
      optional
      currency
      aria-describedby={`${hintId} ${cashCapId} ${twoMonthsId}`}
      note={
        <>
          <p id={hintId} className="text-xs text-muted-foreground">
            {COPY.capHint}
          </p>
          {showTwoMonths && (
            <p id={twoMonthsId} className="text-xs text-muted-foreground">
              {COPY.capBelowTwoMonths({
                twoMonths: formatCurrency(2 * monthlyAmount),
              })}
            </p>
          )}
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
