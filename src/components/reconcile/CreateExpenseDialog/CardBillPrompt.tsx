"use client";

import { CREATE_EXPENSE_DIALOG_COPY as COPY } from "@/components/reconcile/CreateExpenseDialog/CreateExpenseDialog.copy";
import { Button } from "@/components/ui/button";
import type { CardBillMatch } from "@/lib/credit-cards/card-bill";

export interface CardBillPromptProps {
  match: CardBillMatch;
  onAddAsCard: () => void;
  onDismiss: () => void;
}

/** Steers a card's bill away from being entered as an expense. */
export function CardBillPrompt({
  match,
  onAddAsCard,
  onDismiss,
}: CardBillPromptProps) {
  return (
    <div
      role="status"
      className="flex flex-col gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm"
    >
      <p>
        {match === "existing-card" ? COPY.existingCardNote : COPY.cardBillNote}
      </p>
      <div className="flex flex-wrap gap-2">
        {match === "card-bill" && (
          <Button type="button" size="sm" onClick={onAddAsCard}>
            {COPY.addAsCardButton}
          </Button>
        )}
        <Button type="button" size="sm" variant="outline" onClick={onDismiss}>
          {COPY.keepAsExpenseButton}
        </Button>
      </div>
    </div>
  );
}
