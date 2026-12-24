import {
  ledgerTradeOf,
  postureTradeOf,
  type TradeBreakdown,
  type TradeRule,
} from "@/lib/reconciliation/posture-recommendation";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What set a month's trade apart from the planned one, measured before any
 * trade, as a positive amount: the cash missing, the free cash a buy was cut
 * to, or what the holdings were worth, the most a sale could raise. A sale
 * capped at the holdings' worth carries the shortfall it was covering, if any.
 */
export type TradeLimit =
  | { amount: number; by: "cashShortfall" }
  | { amount: number; by: "freeCash" }
  | { amount: number; by: "holdings"; shortfall?: number };

/**
 * How a month's trade adds up, each step signed so a buy is positive and a
 * sale negative: `ledgers + alreadyInvested + posture = planned`, then
 * `planned + cashShort + overHoldings = amount` (#1213). The trade is the
 * planned one unless a limit held it back.
 */
export interface TradeSteps {
  /**
   * What was already invested this month comes off a buy (zero or less); a
   * sale earlier in the month adds to it instead (more than zero).
   */
  alreadyInvested: number;
  /** The trade itself: still to buy (+) or to sell (−). */
  amount: number;
  /**
   * How far the planned trade would leave cash short, taken off it (zero or
   * less): the planned trade plus this is the free cash before any trade.
   */
  cashShort: number;
  /**
   * What a sale would need beyond the holdings' worth, given back (zero or
   * more): no sale raises more than the holdings are worth.
   */
  overHoldings: number;
  /** What the ledgers call for: a buy (+) or a sale (−). */
  ledgers: number;
  /** What held the trade back from the planned one, if anything. */
  limit?: TradeLimit;
  /** The trade the steps add up to, before any limit. */
  planned: number;
  /** What the posture does with the margin left once the ledgers trade. */
  posture: number;
  /** The posture the trade was worked out under. */
  postureUsed: TradeBreakdown["posture"];
}

// The rules `recommendTrade` decides today (#709). Months closed under an
// older rule stored too little to replay it.
const STEP_RULES: ReadonlySet<TradeRule> = new Set([
  "aggressiveCatchUp",
  "cashShortfall",
  "conservativeAhead",
  "ledgersOnly",
]);

/**
 * Splits a month's trade into the steps `recommendTrade` took, replayed from
 * the figures it stored with the same helpers, in whole cents so they add up
 * exactly. Undefined when there is nothing to split: no trade breakdown, no
 * ledgers, or a month closed under a rule from before #709.
 */
export function tradeSteps(trade?: TradeBreakdown): TradeSteps | undefined {
  if (
    trade?.ledgerTarget === undefined ||
    trade.behind === undefined ||
    trade.freeCash === undefined ||
    !STEP_RULES.has(trade.rule)
  ) {
    return undefined;
  }
  const ledgerTrade = ledgerTradeOf(
    trade.ledgerTarget,
    trade.alreadyInvestedThisMonth,
  );
  const chosen = postureTradeOf({
    ahead: trade.ahead,
    behind: trade.behind,
    freeCash: trade.freeCash,
    ledgerTrade,
    posture: trade.posture,
  }).amount;
  const ledgers = dollarsToWholeCents(trade.ledgerTarget);
  const afterLedgers = dollarsToWholeCents(ledgerTrade);
  const afterPosture = dollarsToWholeCents(chosen);
  const amount = dollarsToWholeCents(trade.amount);
  const freeCash = dollarsToWholeCents(trade.freeCash);
  const short = trade.rule === "cashShortfall";
  // `+ 0` turns a −0 (an empty holdings floor) into 0, which formats unsigned.
  const dollars = (cents: number) => cents / 100 + 0;
  const afterCash = short ? freeCash : afterPosture;
  // The holdings' worth binds last; the shortfall it trimmed stays with it.
  const limit: TradeLimit | undefined =
    amount !== afterCash
      ? {
          amount: dollars(-amount),
          by: "holdings",
          ...(short && freeCash < 0 && { shortfall: dollars(-freeCash) }),
        }
      : !short
        ? undefined
        : freeCash < 0
          ? { amount: dollars(-freeCash), by: "cashShortfall" }
          : { amount: dollars(freeCash), by: "freeCash" };
  return {
    alreadyInvested: (afterLedgers - ledgers) / 100,
    amount: dollars(amount),
    cashShort: dollars(afterCash - afterPosture),
    ledgers: ledgers / 100,
    ...(limit && { limit }),
    overHoldings: dollars(amount - afterCash),
    planned: afterPosture / 100,
    posture: (afterPosture - afterLedgers) / 100,
    postureUsed: trade.posture,
  };
}
