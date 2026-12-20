"use client";

import { useId } from "react";

import { BUDGET_FIELD_COPY } from "@/components/ledger-transactions/BudgetField/BudgetField.copy";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { canSpendFromBudgetOn } from "@/lib/budgets/budget-figures";
import { type CalendarDay, formatCalendarDay } from "@/lib/calendar-day";

/** A budget an expense can be spent from. */
export interface BudgetOption {
  id: string;
  name: string;
  /** The day it was created: it takes no spending dated earlier. */
  createdAt?: CalendarDay;
}

export interface BudgetFieldProps {
  budgets: BudgetOption[];
  /** The picked budget's id, or "" for none. */
  value: string;
  onChange: (budgetId: string) => void;
  /** The expense's date: a budget created after it can't take it. */
  date: CalendarDay;
}

/**
 * Whether `budgetId` ("" for none) can take an expense on `date`: none always
 * can, and a budget only from the day it was created.
 */
export function isBudgetChoiceValid(
  budgets: BudgetOption[],
  budgetId: string,
  date: CalendarDay,
): boolean {
  const budget = budgets.find((b) => b.id === budgetId);
  return budget === undefined || canSpendFromBudgetOn(budget, date);
}

/** Picks the budget an expense was spent from, if any (#759). */
export function BudgetField({
  budgets,
  value,
  onChange,
  date,
}: BudgetFieldProps) {
  const selectId = useId();
  const errorId = `${selectId}-error`;
  const picked = budgets.find((budget) => budget.id === value);
  const tooEarly =
    picked?.createdAt !== undefined && !canSpendFromBudgetOn(picked, date)
      ? BUDGET_FIELD_COPY.tooEarly(
          picked.name,
          formatCalendarDay(picked.createdAt),
        )
      : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={selectId}>{BUDGET_FIELD_COPY.label}</Label>
      <Select
        id={selectId}
        value={value}
        aria-invalid={tooEarly !== undefined}
        aria-describedby={tooEarly !== undefined ? errorId : undefined}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        <option value="">{BUDGET_FIELD_COPY.noBudget}</option>
        {budgets.map((budget) => (
          <option key={budget.id} value={budget.id}>
            {budget.name}
          </option>
        ))}
      </Select>
      {tooEarly !== undefined && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {tooEarly}
        </p>
      )}
    </div>
  );
}
