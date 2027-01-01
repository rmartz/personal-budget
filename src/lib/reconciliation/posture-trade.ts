import { Posture } from "@/lib/firebase/schema/investments";
import { toCents } from "@/lib/reconciliation/to-cents";
import type { TradeRule } from "@/lib/reconciliation/trade-breakdown";

/**
 * The trades the ledgers call for, less what was already traded this month in
 * the same direction (#1080): a buy less what was already bought, a sale less
 * what was already sold, each down to nothing. A trade the other way is never
 * undone or made up for: what was sold never adds a buy, and what was bought
 * never adds to a sale, so nobody is told to undo a trade they just made.
 * `netTraded` is the month's buys less its sales, negative when more was sold.
 */
export function ledgerTradeOf(ledgerTarget: number, netTraded: number): number {
  if (ledgerTarget > 0) {
    return Math.max(0, toCents(ledgerTarget - Math.max(0, netTraded)));
  }
  if (ledgerTarget < 0) {
    return Math.min(0, toCents(ledgerTarget + Math.max(0, -netTraded)));
  }
  return 0;
}

export interface PostureTradeInput {
  ahead: number;
  behind: number;
  freeCash: number;
  /**
   * The ledgers' trades: a sale less what is already in cash or covered by it,
   * a buy less what is already held.
   */
  ledgerTrade: number;
  posture: Posture;
}

/**
 * The ledgers' trades, and what the posture does with the margin left, before
 * any cash shortfall changes it.
 */
export function postureTradeOf({
  ahead,
  behind,
  freeCash,
  ledgerTrade,
  posture,
}: PostureTradeInput): { amount: number; rule: TradeRule } {
  if (posture === Posture.Conservative && ahead > 0) {
    return {
      amount: toCents(ledgerTrade - ahead),
      rule: "conservativeAhead",
    };
  }
  const spare = Math.max(0, toCents(freeCash - ledgerTrade));
  if (posture === Posture.Aggressive && behind > 0 && spare > 0) {
    return {
      amount: toCents(ledgerTrade + Math.min(behind, spare)),
      rule: "aggressiveCatchUp",
    };
  }
  return { amount: ledgerTrade, rule: "ledgersOnly" };
}
