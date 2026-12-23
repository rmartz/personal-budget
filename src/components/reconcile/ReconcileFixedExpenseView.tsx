"use client";

import { AMOUNT_TEXT_CLASS } from "@/components/currency-input";
import { AMOUNT_WIDTH_CLASS } from "@/components/reconcile/amount-row-columns";
import {
  AMOUNT_ASIDE_CLASS,
  SAVE_MARK_CLASS,
} from "@/components/reconcile/amount-row-columns";
import { RECONCILE_FIXED_EXPENSE_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileFixedExpenseView.copy";
import { Button } from "@/components/ui/button";
import { currencyFormatter } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface ReconcileFixedExpenseViewProps {
  /** The expense's amount, which the month counts. */
  amount: number;
  name: string;
  onEdit: () => void;
}

/** An expense that is the same every month: its amount, with no input. */
export function ReconcileFixedExpenseView({
  amount,
  name,
  onEdit,
}: ReconcileFixedExpenseViewProps) {
  return (
    <li className="flex items-center gap-3">
      <p className="min-w-0 flex-1 text-sm break-words font-medium">{name}</p>
      {/* Lined up with the text in the inputs above and below it. */}
      <span className={cn(AMOUNT_TEXT_CLASS, AMOUNT_WIDTH_CLASS)}>
        {currencyFormatter.format(amount)}
      </span>
      <span className={AMOUNT_ASIDE_CLASS}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={COPY.editAriaLabel(name)}
          onClick={onEdit}
        >
          {COPY.editButton}
        </Button>
      </span>
      {/* Holds the save mark's place, which a fixed amount never has. */}
      <span aria-hidden="true" className={SAVE_MARK_CLASS} />
    </li>
  );
}
