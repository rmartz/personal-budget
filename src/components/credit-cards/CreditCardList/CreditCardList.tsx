"use client";

import { useId } from "react";

import { cardPaymentLine } from "@/components/credit-cards/card-payment-line";
import {
  type CardBalancesState,
  cardRowFigures,
} from "@/components/credit-cards/CreditCardList/card-row-figures";
import { CardDetail } from "@/components/credit-cards/CreditCardList/CardDetail";
import { CREDIT_CARD_LIST_COPY as COPY } from "@/components/credit-cards/CreditCardList/CreditCardList.copy";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  SwipeReveal,
  useSwipeOpenRow,
} from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface CreditCardListProps {
  /**
   * The cash accounts, to name the one that pays each card; undefined until
   * they load, when the line is left out.
   */
  accounts?: ReconciliationAccount[];
  /** Each card's latest balances; undefined while loading, "unavailable" on failure. */
  balances?: CardBalancesState;
  /**
   * This month's stored balances are loaded, so Update balance can open with
   * them filled in.
   */
  canUpdateBalance?: boolean;
  cards: CreditCard[];
  /** The user's current month, `YYYY-MM`, to say how old a balance is. */
  currentMonth: string;
  /** The cards failed to load. */
  hasError?: boolean;
  /** The cards are still loading. */
  isLoading?: boolean;
  onDeleteCard: (card: CreditCard) => void;
  onEditCard: (card: CreditCard) => void;
  /** Opens this month's balances for the card (#993). */
  onUpdateBalance: (card: CreditCard) => void;
  /** The Primary account, which pays a card that names none (#1212). */
  primaryAccountId?: string;
  /** The cards with a balance recorded this month, which Update it. */
  recordedCardIds?: ReadonlySet<string>;
}

const NONE_RECORDED: ReadonlySet<string> = new Set();

export function CreditCardList({
  accounts,
  balances,
  canUpdateBalance = false,
  cards,
  currentMonth,
  hasError = false,
  isLoading = false,
  onDeleteCard,
  onEditCard,
  onUpdateBalance,
  primaryAccountId,
  recordedCardIds = NONE_RECORDED,
}: CreditCardListProps) {
  const headingId = useId();
  const isReady = !isLoading && !hasError;
  const swipeRow = useSwipeOpenRow();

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
              // On touch screens a left swipe reveals Edit and Delete in
              // place of their buttons; Update balance stays on the row.
              <li key={card.id} className="alternating-row">
                <SwipeReveal
                  actions={editDeleteActions({
                    onDelete: () => {
                      onDeleteCard(card);
                    },
                    onEdit: () => {
                      onEditCard(card);
                    },
                  })}
                  {...swipeRow(card.id)}
                >
                  <div className="flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-medium break-words">
                        {card.name}
                      </span>
                      <CardDetail
                        figures={cardRowFigures(
                          card.id,
                          balances,
                          currentMonth,
                        )}
                        payment={
                          accounts === undefined
                            ? undefined
                            : cardPaymentLine(card, accounts, primaryAccountId)
                        }
                      />
                    </div>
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
                        className={HIDDEN_ON_TOUCH_SCREENS}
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
                        className={HIDDEN_ON_TOUCH_SCREENS}
                        aria-label={COPY.deleteAriaLabel(card.name)}
                        onClick={() => {
                          onDeleteCard(card);
                        }}
                      >
                        {COPY.deleteButton}
                      </Button>
                    </div>
                  </div>
                </SwipeReveal>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
