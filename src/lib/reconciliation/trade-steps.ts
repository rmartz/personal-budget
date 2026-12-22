import {
  ledgerTradeOf,
  postureTradeOf,
  type TradeBreakdown,
  type TradeRule,
} from "@/lib/reconciliation/posture-recommendation";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * How a month's trade adds up, each step signed so a buy is positive and a
 * sale negative: `ledgers + alreadyInvested + posture + cash = amount`.
 */
export interface TradeSteps {
  /** What was already invested this month comes off a buy (zero or less). */
  alreadyInvested: number;
  /** The trade itself: still to buy (+) or to sell (−). */
  amount: number;
  /** Buying less, or selling to cover, so cash isn't left short. */
  cash: number;
  /** What the ledgers call for: a buy (+) or a sale (−). */
  ledgers: number;
  /** What the posture does with the margin left once the ledgers trade. */
  posture: number;
}

// The rules `recommendTrade` decides today (#709). Months closed under an
// older rule stored too little to replay it.
const STEP_RULES = new Set<TradeRule>([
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
  return {
    alreadyInvested: (afterLedgers - ledgers) / 100,
    amount: amount / 100,
    cash: (amount - afterPosture) / 100,
    ledgers: ledgers / 100,
    posture: (afterPosture - afterLedgers) / 100,
  };
}
