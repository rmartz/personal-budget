import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

/** Words that name a card's bill rather than something bought with a card. */
const CARD_BILL_WORDS =
  /\b(credit[\s-]*card|card[\s-]+(bill|payment|balance)|visa|mastercard|amex|american\s+express)\b/i;

/** `"existing-card"`: one of the user's cards by name. */
export type CardBillMatch = "card-bill" | "existing-card";

/**
 * Whether an expense's name looks like a card's bill, which the card's own
 * balances already count: `"existing-card"` when it is one of the user's
 * cards by name, `"card-bill"` when it reads like one, else undefined.
 */
export function cardBillMatch(
  name: string,
  cards: CreditCard[] | undefined,
): CardBillMatch | undefined {
  const trimmed = name.trim().toLowerCase();
  if (trimmed === "") return undefined;
  if (cards?.some((card) => card.name.trim().toLowerCase() === trimmed)) {
    return "existing-card";
  }
  return CARD_BILL_WORDS.test(trimmed) ? "card-bill" : undefined;
}
