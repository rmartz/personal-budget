import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

/** Words that name a card's bill rather than something bought with a card. */
const CARD_BILL_WORDS =
  /\b(credit[\s-]*cards?|card[\s-]+(bill|payment|balance)s?|visa|mastercard|amex|american\s+express)\b/i;

/** Card names shorter than this are too likely to turn up in other names. */
const MIN_CARD_NAME_LENGTH = 3;

/** `"existing-card"`: names one of the user's cards. */
export type CardBillMatch = "card-bill" | "existing-card";

function namesCard(name: string, card: CreditCard): boolean {
  const cardName = card.name.trim().toLowerCase();
  if (cardName.length < MIN_CARD_NAME_LENGTH) return name === cardName;
  const escaped = cardName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\W)${escaped}($|\\W)`).test(name);
}

/**
 * Whether an expense's name looks like a card's bill, which the card's own
 * balances already count: `"existing-card"` when it names one of the user's
 * cards ("Rewards Card payment"), `"card-bill"` when it reads like one, else
 * undefined.
 */
export function cardBillMatch(
  name: string,
  cards: CreditCard[] | undefined,
): CardBillMatch | undefined {
  const trimmed = name.trim().toLowerCase();
  if (trimmed === "") return undefined;
  if (cards?.some((card) => namesCard(trimmed, card))) return "existing-card";
  return CARD_BILL_WORDS.test(trimmed) ? "card-bill" : undefined;
}
