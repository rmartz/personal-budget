"use client";

import type { BudgetForm } from "@/components/budgets/BudgetDialog/budget-form";
import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { amountFromText } from "@/components/currency-input";
import { GoalFormField } from "@/components/savings-goals/GoalFormField";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  BUDGET_REPEATS,
  type BudgetRepeat,
  isLongerRepeat,
  LONGER_REPEAT_MONTHS,
  steadyMonthlyAmount,
} from "@/lib/budgets/budget-repeat";
import { monthlyAmountOf } from "@/lib/budgets/longer-period";
import { formatCurrency, formatWholeCurrency } from "@/lib/formatters";

export interface BudgetRepeatFieldsProps {
  idPrefix: string;
  form: Pick<BudgetForm, "amount" | "repeat">;
  /** An edit that picks another choice, which applies from today on. */
  isChanged: boolean;
  amountError: string | undefined;
  onRepeatChange: (repeat: BudgetRepeat) => void;
  onAmountChange: (amount: string) => void;
}

/** What an amount not for a month collects each month, once it is entered. */
function steadyNote({ amount, repeat }: BudgetRepeatFieldsProps["form"]) {
  const entered = amountFromText(amount);
  if (repeat === "month" || entered === undefined || !(entered > 0))
    return undefined;
  if (isLongerRepeat(repeat))
    return COPY.steadyMonthly[repeat]({
      amount: formatCurrency(
        monthlyAmountOf({
          amount: entered,
          months: LONGER_REPEAT_MONTHS[repeat],
        }),
      ),
    });
  const steady = steadyMonthlyAmount(repeat, entered);
  return COPY.steadyMonthly[repeat]({
    amount:
      repeat === "twiceMonthly"
        ? formatCurrency(steady)
        : formatWholeCurrency(steady, "cost"),
  });
}

/**
 * How often a Budget repeats, and its amount for each time (#1307), with
 * what one not entered by the month collects each month (#1392).
 */
export function BudgetRepeatFields({
  idPrefix,
  form,
  isChanged,
  amountError,
  onRepeatChange,
  onAmountChange,
}: BudgetRepeatFieldsProps) {
  const repeatId = `${idPrefix}-repeat`;
  const changedId = `${repeatId}-changed`;
  const steadyId = `${idPrefix}-steady`;
  const steady = steadyNote(form);
  return (
    <>
      <div className="flex flex-col gap-1">
        <Label htmlFor={repeatId}>{COPY.repeatLabel}</Label>
        <Select
          id={repeatId}
          aria-describedby={isChanged ? changedId : undefined}
          value={form.repeat}
          onChange={(e) => {
            const next = BUDGET_REPEATS.find((r) => r === e.target.value);
            if (next !== undefined) onRepeatChange(next);
          }}
        >
          {BUDGET_REPEATS.map((option) => (
            <option key={option} value={option}>
              {COPY.repeatOptions[option]}
            </option>
          ))}
        </Select>
        {isChanged && (
          <p id={changedId} className="text-xs text-muted-foreground">
            {COPY.repeatChanged}
          </p>
        )}
      </div>
      <GoalFormField
        id={`${idPrefix}-amount`}
        label={COPY.amountLabels[form.repeat]}
        currency
        aria-describedby={steady === undefined ? undefined : steadyId}
        note={
          steady !== undefined && (
            <p id={steadyId} className="text-xs text-muted-foreground">
              {steady}
            </p>
          )
        }
        error={amountError}
        value={form.amount}
        onValueChange={onAmountChange}
      />
    </>
  );
}
