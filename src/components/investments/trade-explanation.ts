import { TRADE_EXPLANATION_COPY as COPY } from "@/components/investments/copy";
import { formatCurrency } from "@/lib/formatters";
import { isShortfallSale } from "@/lib/reconciliation/posture-trade";
import type { TradeBreakdown } from "@/lib/reconciliation/trade-breakdown";

const money = (amount: number) => formatCurrency(Math.abs(amount));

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

/** What Conservative leaves unsold because it is scheduled to invest (#1359). */
function leadScheduledSentences({ scheduledToInvest }: TradeBreakdown) {
  return scheduledToInvest === undefined
    ? []
    : [COPY.leadScheduled({ amount: money(scheduledToInvest) })];
}

/** What Conservative leaves unsold because cash covered an earlier sale (#1432). */
function keptSentences({ kept }: TradeBreakdown) {
  return kept === undefined ? [] : [COPY.kept({ amount: money(kept) })];
}

/** The Ledgers' money a posture that doesn't buy it back leaves in cash (#1368). */
function notInvestedSentences({ notInvested }: TradeBreakdown) {
  return notInvested === undefined
    ? []
    : [COPY.notInvested({ amount: money(notInvested) })];
}

/**
 * The figures the rule that decided the trade turns on, then the rule and what
 * it leads to.
 */
function ruleSentences(trade: TradeBreakdown): string[] {
  const result = outcome(trade.amount);
  const freeCash = trade.freeCash ?? -trade.cashGap;
  switch (trade.rule) {
    case "aggressiveCatchUp":
      return [
        COPY.behindAfterLedgers(money(trade.behind ?? 0)),
        COPY.cashLeft(money(freeCash)),
        COPY.rule.aggressiveCatchUp(result),
      ];
    case "cashShortfall":
      return [
        ...keptSentences(trade),
        freeCash < 0
          ? COPY.cashShort(money(freeCash))
          : COPY.cashLeft(money(freeCash)),
        ...(trade.scheduledDeposits === undefined
          ? []
          : [
              COPY.scheduledDeposits({
                amount: money(trade.scheduledDeposits),
              }),
            ]),
        COPY.rule.cashShortfall(result),
      ];
    case "conservativeAhead":
      return [
        ...keptSentences(trade),
        ...leadScheduledSentences(trade),
        aheadSentence(trade),
        COPY.rule.conservativeAhead(result),
      ];
    case "ledgersOnly":
      return [
        ...keptSentences(trade),
        ...leadScheduledSentences(trade),
        ...notInvestedSentences(trade),
        COPY.rule.ledgersOnly[trade.posture](result),
      ];
    // Rules before #709, still explained for the months closed under them.
    case "aggressiveBuy":
      return [COPY.rule.aggressiveBuy(result)];
    case "aggressiveSale":
      return [
        trade.cashGap > 0
          ? COPY.cashShort(money(trade.cashGap))
          : COPY.cashCovered,
        aheadSentence(trade),
        COPY.rule.aggressiveSale(result),
      ];
    case "conservativeBuy":
    case "conservativeSale":
      return [aheadSentence(trade), COPY.rule[trade.rule](result)];
    case "balancedBuy":
    case "balancedNone":
    case "balancedSale":
      return [COPY.rule[trade.rule](result)];
    case "noLedgers":
      return [];
  }
}

/**
 * Why the month's trade is what it is, as the card shows it: what was already
 * traded this month, then the deciding rule and what it leads to. `explainTrade`
 * adds the Ledgers' and margin figures before these.
 */
export function explainTradeRule(trade: TradeBreakdown): string[] {
  return trade.ledgerTarget === undefined
    ? [COPY.noLedgers]
    : [
        ...alreadyTradedSentences(trade),
        ...lessLedgerTradeSentences(trade),
        ...ruleSentences(trade),
      ];
}

function alreadyTradedSentences({
  alreadyInvestedThisMonth,
}: TradeBreakdown): string[] {
  if (alreadyInvestedThisMonth > 0)
    return [COPY.alreadyInvested(money(alreadyInvestedThisMonth))];
  if (alreadyInvestedThisMonth < 0)
    return [COPY.alreadySold(money(-alreadyInvestedThisMonth))];
  return [];
}

/**
 * Why the trade is smaller than the one the Ledgers call for: what of a sale is
 * already in cash (#1368) or covered by it, or what of a buy is, or may be,
 * already held (#1432).
 */
function lessLedgerTradeSentences(trade: TradeBreakdown): string[] {
  const { buyAlreadyHeld, buyMayBeHeld, saleAlreadyInCash, saleCovered } =
    trade;
  return [
    ...(buyAlreadyHeld === undefined || isShortfallSale(trade)
      ? []
      : [COPY.buyAlreadyHeld({ amount: money(buyAlreadyHeld) })]),
    ...(buyMayBeHeld === undefined
      ? []
      : [COPY.buyMayBeHeld({ amount: money(buyMayBeHeld) })]),
    ...(saleAlreadyInCash === undefined
      ? []
      : [COPY.saleAlreadyInCash({ amount: money(saleAlreadyInCash) })]),
    ...(saleCovered === undefined
      ? []
      : [COPY.saleCovered({ amount: money(saleCovered) })]),
  ];
}

/**
 * How the month's trade was reached under its posture, sentence by sentence, from
 * the figures and rule `recommendTrade` worked it out with.
 */
export function explainTrade(trade: TradeBreakdown): string[] {
  const { ledgerTarget, margin } = trade;
  if (ledgerTarget === undefined) return [COPY.noLedgers];
  return [
    ledgersSentence(ledgerTarget),
    marginSentence(margin),
    ...alreadyTradedSentences(trade),
    ...lessLedgerTradeSentences(trade),
    ...ruleSentences(trade),
  ];
}
