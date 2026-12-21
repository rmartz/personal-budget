"use client";

import { useId } from "react";

import { EXPENSE_PAID_FROM_FIELD_COPY as COPY } from "@/components/expenses/ExpensePaidFromField/ExpensePaidFromField.copy";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

export interface ExpensePaidFromFieldProps {
  cardId: string | undefined;
  /** Undefined until the cards load, when a note replaces the choice. */
  cards: CreditCard[] | undefined;
  onCardIdChange: (cardId: string | undefined) => void;
}

/**
 * Whether an expense is paid from cash or charged to one of the user's cards.
 * Hidden when they have no cards, since there is nothing to choose.
 */
export function ExpensePaidFromField({
  cardId,
  cards,
  onCardIdChange,
}: ExpensePaidFromFieldProps) {
  const selectId = useId();
  const hintId = `${selectId}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      {cards === undefined && (
        <p role="status" className="text-sm text-muted-foreground">
          {COPY.cardsNotLoaded}
        </p>
      )}
      {cards !== undefined && cards.length > 0 && (
        <>
          <Label htmlFor={selectId}>{COPY.label}</Label>
          <Select
            id={selectId}
            value={cardId ?? ""}
            aria-describedby={cardId === undefined ? undefined : hintId}
            onChange={(e) => {
              onCardIdChange(
                e.target.value === "" ? undefined : e.target.value,
              );
            }}
          >
            <option value="">{COPY.cash}</option>
            {cards.map((card) => (
              <option key={card.id} value={card.id}>
                {card.name}
              </option>
            ))}
          </Select>
          {cardId !== undefined && (
            <p id={hintId} className="text-xs text-muted-foreground">
              {COPY.cardHint}
            </p>
          )}
        </>
      )}
    </div>
  );
}
