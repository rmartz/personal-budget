"use client";

import { useId } from "react";

import { CREDIT_CARD_LIST_COPY as COPY } from "@/components/credit-cards/CreditCardList/CreditCardList.copy";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

export interface CreditCardListProps {
  /**
   * This month's stored balances are loaded, so Update balance can open with
   * them filled in.
   */
  canUpdateBalance?: boolean;
  cards: CreditCard[];
  /** The cards failed to load. */
  hasError?: boolean;
  /** The cards are still loading. */
  isLoading?: boolean;
  onDeleteCard: (card: CreditCard) => void;
  onEditCard: (card: CreditCard) => void;
  /** Opens this month's balances for the card (#993). */
  onUpdateBalance: (card: CreditCard) => void;
  /** The cards with a balance recorded this month, which Update it. */
  recordedCardIds?: ReadonlySet<string>;
}

const NONE_RECORDED: ReadonlySet<string> = new Set();

export function CreditCardList({
  canUpdateBalance = false,
  cards,
  hasError = false,
  isLoading = false,
  onDeleteCard,
  onEditCard,
  onUpdateBalance,
  recordedCardIds = NONE_RECORDED,
}: CreditCardListProps) {
  const headingId = useId();
  const isReady = !isLoading && !hasError;

  return (
    <section
      aria-labelledby={headingId}
      className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 pb-8"
    >
      <h2
        id={headingId}
        className="text-xs font-semibold tracking-widest text-muted-foreground"
      >
        {COPY.heading}
      </h2>

      {hasError && (
        <p role="alert" className="text-sm text-destructive">
          {COPY.loadError}
        </p>
      )}

      {isLoading && !hasError && (
        <p className="text-sm text-muted-foreground">{COPY.loading}</p>
      )}

      {isReady && cards.length === 0 && (
        <p className="text-sm text-muted-foreground">{COPY.emptyState}</p>
      )}

      {isReady && cards.length > 0 && (
        <Card className="overflow-hidden">
          <ul aria-labelledby={headingId} className="divide-y">
            {cards.map((card) => (
              <li
                key={card.id}
                className="flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <span className="min-w-0 font-medium break-words">
                  {card.name}
                </span>
                <div className="flex shrink-0 gap-2 sm:justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!canUpdateBalance}
                    aria-label={COPY.balanceActionAriaLabel({
                      isRecorded: recordedCardIds.has(card.id),
                      name: card.name,
                    })}
                    onClick={() => {
                      onUpdateBalance(card);
                    }}
                  >
                    {COPY.balanceActionButton({
                      isRecorded: recordedCardIds.has(card.id),
                    })}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={COPY.editAriaLabel(card.name)}
                    onClick={() => {
                      onEditCard(card);
                    }}
                  >
                    {COPY.editButton}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={COPY.deleteAriaLabel(card.name)}
                    onClick={() => {
                      onDeleteCard(card);
                    }}
                  >
                    {COPY.deleteButton}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
