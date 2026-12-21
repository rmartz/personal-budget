import type { CreditCard } from "@/lib/firebase/schema/credit-cards";

/** Words that name a card's bill rather than something bought with a card. */
const CARD_BILL_WORDS =
  /\b(credit[\s-]*cards?|card[\s-]+(bill|payment|balance)s?|visa|mastercard|amex|american\s+express)\b/i;

/** Words that make a card's name in an expense mean its bill ("Rewards Card payment"). */
const BILL_WORDS = /\b(bills?|payments?|balances?|statements?)\b/;

/** Card names shorter than this are too likely to turn up in other names. */
const MIN_CARD_NAME_LENGTH = 3;

/** `"existing-card"`: names one of the user's cards, or its bill. */
export type CardBillMatch = "card-bill" | "existing-card";

/** A name as the matching compares it: lowercase, single-spaced, trimmed. */
export function normalizeExpenseName(name: string): string {
  return name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Finds `words` in a name as whole words, not inside a longer word. */
function wordsPattern(words: string): RegExp {
  const escaped = words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `(?<![\\p{L}\\p{M}\\p{N}])${escaped}(?![\\p{L}\\p{M}\\p{N}])`,
    "u",
  );
}

/**
 * Whether the name is one of the user's cards, or that card's bill. A card's
 * name alongside other words ("Store Card groceries") is a purchase, not the
 * card, unless the other words say bill or payment.
 */
function namesCard(name: string, card: CreditCard): boolean {
  const cardName = normalizeExpenseName(card.name);
  if (name === cardName) return true;
  if (cardName.length < MIN_CARD_NAME_LENGTH) return false;
  const pattern = wordsPattern(cardName);
  return pattern.test(name) && BILL_WORDS.test(name.replace(pattern, " "));
}

/**
 * Whether an expense's name looks like a card's bill, which the card's own
 * balances already count: `"existing-card"` when it names one of the user's
 * cards or that card's bill, `"card-bill"` when it reads like a card's bill,
 * else undefined.
 */
export function cardBillMatch(
  name: string,
  cards: CreditCard[] | undefined,
): CardBillMatch | undefined {
  const normalized = normalizeExpenseName(name);
  if (normalized === "") return undefined;
  if (cards?.some((card) => namesCard(normalized, card))) {
    return "existing-card";
  }
  return CARD_BILL_WORDS.test(normalized) ? "card-bill" : undefined;
}
