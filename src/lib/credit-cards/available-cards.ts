import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

/**
 * `cardId`, unless the cards have loaded and none has that id. `cards` is
 * undefined until they load, when the card can't be checked and is kept.
 */
export function availableCardId(
  cardId: string | undefined,
  cards: CreditCard[] | undefined,
): string | undefined {
  return cards === undefined || cards.some(({ id }) => id === cardId)
    ? cardId
    : undefined;
}
