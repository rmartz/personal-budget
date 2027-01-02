import {
  ledgerTradeOf,
  postureTradeOf,
} from "@/lib/reconciliation/posture-trade";
import { affordableBuy } from "@/lib/reconciliation/scheduled-deposits";
import { dollarsToWholeCents, toCents } from "@/lib/reconciliation/to-cents";
import type {
  TradeBreakdown,
  TradeRule,
} from "@/lib/reconciliation/trade-breakdown";

/**
 * What set a month's trade apart from the planned one, measured before any
 * trade, as a positive amount: the cash missing, the free cash a buy was cut
 * to, or what the holdings were worth, the most a sale could raise. A sale
 * capped at the holdings' worth carries the shortfall it was covering, if any.
 * `scheduledDeposits` is the cash left after them, when they cut the buy (#1359).
 */
export type TradeLimit =
  | { amount: number; by: "cashShortfall" }
  | { amount: number; by: "freeCash" }
  | { amount: number; by: "holdings"; shortfall?: number }
  | { amount: number; by: "scheduledDeposits" };

/**
 * How a month's trade adds up, each step signed so a buy is positive and a
 * sale negative: `ledgers + alreadyInvested + buyAlreadyHeld +
 * saleAlreadyInCash + saleCovered + posture = planned`, then `planned +
 * plannedDropped + cashShortfall + beyondFreeCash = needed` (#1213). The trade
 * is the needed one unless the holdings' worth caps a sale at less (`limit`): no
 * sale raises more than the holdings are worth.
 */
export interface TradeSteps {
  /**
   * What was already invested this month comes off a buy (zero or less); a
   * sale earlier in the month adds to it instead (more than zero), net of buys,
   * and the part that was Conservative's gain (#1432) is then in `posture` too.
   */
  alreadyInvested: number;
  /** The trade itself: still to buy (+) or to sell (−). */
  amount: number;
  /**
   * How far a buy goes beyond the free cash, or what of it isn't scheduled for
   * the Ledgers (#1359), taken off it (zero or less).
   * Only when cash isn't short before any trade.
   */
  beyondFreeCash: number;
  /** What of a buy is already held from an earlier month (#1432): zero or less. */
  buyAlreadyHeld: number;
  /**
   * The cash missing before any trade (zero or less): when cash is short, the
   * trade covers it in place of the planned one (`plannedDropped`).
   */
  cashShortfall: number;
  /** What the ledgers call for: a buy (+) or a sale (−). */
  ledgers: number;
  /** What held the trade back from the planned one, if anything. */
  limit?: TradeLimit;
  /** The trade once the cash has its say, before the holdings' worth. */
  needed: number;
  /** The trade the steps add up to, before any limit. */
  planned: number;
  /**
   * The planned trade taken back when a cash shortfall sets the trade in its
   * place: minus the planned trade, or zero.
   */
  plannedDropped: number;
  /** What the posture does with the margin left once the ledgers trade. */
  posture: number;
  /** The posture the trade was worked out under. */
  postureUsed: TradeBreakdown["posture"];
  /** How much of the ledgers' sale was already in cash (#1368): zero or more. */
  saleAlreadyInCash: number;
  /** How much of the ledgers' sale cash covers (#1432): zero or more. */
  saleCovered: number;
  /**
   * When the cash shortfall alone would sell every holding (#1213), whichever
   * rule set the sale: the shortfall, and what cash is still short after it.
   */
  sellsEveryHolding?: { shortfall: number; stillShort: number };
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
 * exactly (`planned-trade.spec.ts` checks the plan against the engine's).
 * Undefined when there is nothing to split: no trade breakdown, no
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
  const soldAsGain = trade.soldAsGain ?? 0;
  const askedTrade = ledgerTradeOf(
    trade.ledgerTarget,
    toCents(trade.alreadyInvestedThisMonth + soldAsGain),
  );
  // As stored, since a month closed before #1368 sold the whole of it.
  const saleAlreadyInCash = trade.saleAlreadyInCash ?? 0;
  const saleCovered = trade.saleCovered ?? 0;
  const buyAlreadyHeld = trade.buyAlreadyHeld ?? 0;
  const chosen = postureTradeOf({
    ahead: trade.ahead,
    behind: trade.behind,
    freeCash: trade.freeCash,
    ledgerTrade: toCents(
      askedTrade - buyAlreadyHeld + saleAlreadyInCash + saleCovered,
    ),
    posture: trade.posture,
  }).amount;
  const ledgers = dollarsToWholeCents(trade.ledgerTarget);
  const afterLedgers = dollarsToWholeCents(askedTrade);
  const inCash = dollarsToWholeCents(saleAlreadyInCash);
  const covered = dollarsToWholeCents(saleCovered);
  const alreadyHeld = dollarsToWholeCents(buyAlreadyHeld);
  // Net of buys, as the month's trades are shown: the gain sold can be more.
  const gainSold = dollarsToWholeCents(
    Math.min(soldAsGain, Math.max(0, -trade.alreadyInvestedThisMonth)),
  );
  const afterPosture = dollarsToWholeCents(chosen);
  const amount = dollarsToWholeCents(trade.amount);
  const freeCash = dollarsToWholeCents(trade.freeCash);
  const short = trade.rule === "cashShortfall";
  const affordable = dollarsToWholeCents(
    affordableBuy(trade.freeCash, trade.scheduledDeposits ?? 0),
  );
  // `+ 0` turns a −0 (an empty holdings floor) into 0, which formats unsigned.
  const dollars = (cents: number) => cents / 100 + 0;
  const afterCash = short ? affordable : afterPosture;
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
          : trade.scheduledDeposits !== undefined
            ? { amount: dollars(affordable), by: "scheduledDeposits" }
            : { amount: dollars(freeCash), by: "freeCash" };
  return {
    alreadyInvested: (afterLedgers - ledgers + gainSold) / 100,
    amount: dollars(amount),
    beyondFreeCash: dollars(
      short && freeCash >= 0 ? affordable - afterPosture : 0,
    ),
    buyAlreadyHeld: dollars(-alreadyHeld),
    cashShortfall: dollars(short && freeCash < 0 ? freeCash : 0),
    ledgers: ledgers / 100,
    ...(limit && { limit }),
    needed: dollars(afterCash),
    planned: afterPosture / 100,
    plannedDropped: dollars(short && freeCash < 0 ? -afterPosture : 0),
    posture:
      (afterPosture -
        afterLedgers +
        alreadyHeld -
        inCash -
        covered -
        gainSold) /
      100,
    postureUsed: trade.posture,
    saleAlreadyInCash: inCash / 100,
    saleCovered: covered / 100,
    // Every holding sold (the holdings' worth binds), with cash short by more.
    ...(amount !== afterCash &&
      -freeCash > -amount && {
        sellsEveryHolding: {
          shortfall: dollars(-freeCash),
          stillShort: dollars(amount - freeCash),
        },
      }),
  };
}
