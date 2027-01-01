import type { ClosedMonth } from "@/lib/firebase/schema/closed-months";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { CardBalances } from "@/lib/firebase/schema/reconciliations";
import { cardExpenses } from "@/lib/reconciliation/card-expenses";
import { cashBreakdown } from "@/lib/reconciliation/cash-breakdown";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What the targets hold for the cards: their statements in Everyday and their
 * pending charges in Savings, counted as `calculateReconciliation` counts them.
 */
export function heldForCards(
  cards: CreditCard[],
  cardBalances: Record<string, CardBalances | undefined>,
): number {
  return (
    cardExpenses(cards, cardBalances).reduce(
      (sum, { amount }) => sum + dollarsToWholeCents(amount),
      0,
    ) / 100
  );
}

/**
 * The same for a closed month, from the rows it kept. Absent when they don't
 * add up to what its result held for Bills and cards together: the rules for
 * counting either may have changed since it closed, so it can't be told apart.
 * A month with no cards held nothing for them, whatever its Bills add up to.
 */
export function closedHeldForCards({
  cards,
  expenses,
  outcome,
}: Pick<ClosedMonth, "cards" | "expenses" | "outcome">): number | undefined {
  const split = outcome.result && cashBreakdown(outcome.result).expensesSplit;
  if (split === undefined) return undefined;
  if (cards.length === 0) return 0;
  const forCards = heldForCards(
    cards,
    Object.fromEntries(cards.map((card) => [card.id, card])),
  );
  // As `heldPayments` counts them: not paid, or paid since the balance.
  const bills = expenses
    .filter(({ held, paid }) => paid !== true || held === true)
    .reduce((sum, { amount }) => sum + dollarsToWholeCents(amount), 0);
  // Everyday held what it could of those due just outside the month too (#1360).
  const nearby = (outcome.result?.nearbyBills?.held ?? []).reduce(
    (sum, { amount }) => sum + dollarsToWholeCents(amount),
    0,
  );
  return bills + nearby + dollarsToWholeCents(forCards) ===
    dollarsToWholeCents(split.expenses)
    ? forCards
    : undefined;
}
