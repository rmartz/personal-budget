"use client";

import { Button } from "@/components/ui/button";
import { currencyFormatter } from "@/lib/formatters";
import { toCents } from "@/lib/reconciliation/to-cents";

import { RECONCILE_FIXED_EXPENSE_VIEW_COPY as COPY } from "./ReconcileFixedExpenseView.copy";

export interface ReconcileFixedExpenseViewProps {
  /** The expense's amount today. */
  currentAmount: number;
  name: string;
  onEdit: () => void;
  /** The amount the month was saved with, if it has one. */
  savedAmount?: number;
  /** The month has been saved. */
  isSaved?: boolean;
  /** Show the saved amount, because the month is shown as it was saved. */
  showsSavedAmount?: boolean;
}

/** An expense that is the same every month: its amount, with no input. */
export function ReconcileFixedExpenseView({
  currentAmount,
  isSaved = false,
  name,
  onEdit,
  savedAmount,
  showsSavedAmount = false,
}: ReconcileFixedExpenseViewProps) {
  const current = currencyFormatter.format(currentAmount);
  const saved =
    savedAmount === undefined
      ? undefined
      : currencyFormatter.format(savedAmount);
  const differs =
    savedAmount !== undefined &&
    toCents(savedAmount) !== toCents(currentAmount);
  const note =
    isSaved && saved === undefined
      ? COPY.notSaved
      : differs && saved !== undefined
        ? showsSavedAmount
          ? COPY.expenseNow(current)
          : COPY.savedAs(saved)
        : undefined;

  return (
    <li className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        {note !== undefined && (
          <p className="text-xs text-muted-foreground">{note}</p>
        )}
      </div>
      <span className="text-sm tabular-nums">
        {showsSavedAmount ? (saved ?? current) : current}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={COPY.editAriaLabel(name)}
        onClick={onEdit}
      >
        {COPY.editButton}
      </Button>
    </li>
  );
}
