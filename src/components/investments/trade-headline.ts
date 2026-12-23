import { RECOMMENDATION_CARD_COPY } from "@/components/investments/copy";
import { currencyFormatter } from "@/lib/formatters";

/**
 * A trade in a few words: "Buy $500.00", "Sell $200.00" or that there is
 * none. With `tradedThisMonth` (the month's recorded trades net to something),
 * none says nothing more is needed, not that nothing was (#1210).
 */
export function tradeHeadline(amount: number, tradedThisMonth = false): string {
  const magnitude = currencyFormatter.format(Math.abs(amount));
  return amount > 0
    ? RECOMMENDATION_CARD_COPY.buy(magnitude)
    : amount < 0
      ? RECOMMENDATION_CARD_COPY.sell(magnitude)
      : tradedThisMonth
        ? RECOMMENDATION_CARD_COPY.holdAfterTrades
        : RECOMMENDATION_CARD_COPY.hold;
}
