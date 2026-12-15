import { Posture } from "@/lib/firebase/schema/investments";
import { currencyFormatter } from "@/lib/formatters";
import type { TradeBreakdown } from "@/lib/reconciliation/posture-recommendation";

import { TRADE_EXPLANATION_COPY as COPY } from "./copy";

const money = (amount: number) => currencyFormatter.format(Math.abs(amount));

function marginSentence(margin: number): string {
  if (margin > 0) return COPY.marginAhead(money(margin));
  if (margin < 0) return COPY.marginBehind(money(margin));
  return COPY.marginEven;
}

function ledgersSentence(ledgerTarget: number): string {
  if (ledgerTarget > 0) return COPY.ledgersBuy(money(ledgerTarget));
  if (ledgerTarget < 0) return COPY.ledgersSell(money(ledgerTarget));
  return COPY.ledgersNone;
}

function outcome(amount: number): string {
  if (amount > 0) return COPY.outcome.buy(money(amount));
  if (amount < 0) return COPY.outcome.sell(money(amount));
  return COPY.outcome.hold;
}

/**
 * How far investments are ahead once the ledgers' month counts. The figure
 * leaves out money already invested this month, so say so when there is some.
 */
function aheadSentence({ ahead, alreadyInvestedThisMonth }: TradeBreakdown) {
  if (alreadyInvestedThisMonth > 0) {
    return ahead > 0
      ? COPY.aheadBeforeInvesting(money(ahead))
      : COPY.notAheadBeforeInvesting;
  }
  return ahead > 0
    ? COPY.aheadAfterLedgers(money(ahead))
    : COPY.notAheadAfterLedgers;
}

/**
 * The posture's own steps: the figures its rule turns on, then the rule and
 * what it leads to. Follows `recommendTrade`'s branches.
 */
function ruleSentences(trade: TradeBreakdown, ledgerTarget: number): string[] {
  const result = outcome(trade.amount);
  if (trade.posture === Posture.Aggressive) {
    return ledgerTarget > 0
      ? [COPY.rule.aggressiveBuy(result)]
      : [
          trade.cashGap > 0
            ? COPY.cashShort(money(trade.cashGap))
            : COPY.cashCovered,
          aheadSentence(trade),
          COPY.rule.aggressiveSale(result),
        ];
  }
  if (trade.posture === Posture.Conservative) {
    return [
      aheadSentence(trade),
      ledgerTarget > 0
        ? COPY.rule.conservativeBuy(result)
        : COPY.rule.conservativeSale(result),
    ];
  }
  if (ledgerTarget > 0) return [COPY.rule.balancedBuy(result)];
  if (ledgerTarget < 0) return [COPY.rule.balancedSale(result)];
  return [COPY.rule.balancedNone(result)];
}

/**
 * How a saved trade was reached under its posture, sentence by sentence, from
 * the figures `recommendTrade` worked it out with.
 */
export function explainTrade(trade: TradeBreakdown): string[] {
  const { alreadyInvestedThisMonth, ledgerTarget, margin } = trade;
  if (ledgerTarget === undefined) return [COPY.noLedgers];
  return [
    ledgersSentence(ledgerTarget),
    marginSentence(margin),
    ...(alreadyInvestedThisMonth > 0
      ? [COPY.alreadyInvested(money(alreadyInvestedThisMonth))]
      : []),
    ...ruleSentences(trade, ledgerTarget),
  ];
}
