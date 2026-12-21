"use client";

import { useId } from "react";

import { EXPENSE_PAID_FROM_FIELD_COPY as COPY } from "@/components/expenses/ExpensePaidFromField/ExpensePaidFromField.copy";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

// Database keys can't contain "#", so no card has this id.
const ADD_CARD = "#add-card";

export interface ExpensePaidFromFieldProps {
  cardId: string | undefined;
  /** Undefined until the cards load, when a note replaces the choice. */
  cards: CreditCard[] | undefined;
  /** Opens the form for a new card, which is chosen once it's saved. */
  onAddCard: () => void;
  onCardIdChange: (cardId: string | undefined) => void;
}

/** Whether an expense is paid from cash or charged to a card. */
export function ExpensePaidFromField({
  cardId,
  cards,
  onAddCard,
  onCardIdChange,
}: ExpensePaidFromFieldProps) {
  const selectId = useId();
  const hintId = `${selectId}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      {cards === undefined ? (
        <p role="status" className="text-sm text-muted-foreground">
          {COPY.cardsNotLoaded}
        </p>
      ) : (
        <>
          <Label htmlFor={selectId}>{COPY.label}</Label>
          <Select
            id={selectId}
            value={cardId ?? ""}
            aria-describedby={cardId === undefined ? undefined : hintId}
            onChange={(e) => {
              if (e.target.value === ADD_CARD) {
                onAddCard();
                return;
              }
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
            <option value={ADD_CARD}>{COPY.addCard}</option>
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
