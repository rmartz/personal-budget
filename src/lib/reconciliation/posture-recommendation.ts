import { Posture } from "@/lib/firebase/schema/investments";

import { toCents } from "./to-cents";

export interface TradeRecommendationInput {
  /** Contributions already made to investment holdings this month. */
  alreadyInvestedThisMonth: number;
  /** Cash missing before any trade: see `calculateCashGap`. */
  cashGap: number;
  /**
   * What the ledgers call for this month: a buy (+) or a sale (−). Undefined
   * when there are no ledgers.
   */
  ledgerTarget: number | undefined;
  /**
   * Holdings less this month's contributions, minus the ledgers' month-start
   * investment portions: the market movement.
   */
  margin: number;
  posture: Posture;
}

/**
 * How far investments are ahead of the ledgers' month-end investment portions,
 * before the recommended trade. Below zero means behind.
 *
 * The margin is measured from the month's start, so this takes off the trade
 * the ledgers call for and adds back contributions that went toward it.
 * Contributions beyond that are left out: over-investing isn't a reason to sell.
 */
function amountAhead({
  alreadyInvestedThisMonth,
  ledgerTarget,
  margin,
}: Pick<TradeRecommendationInput, "alreadyInvestedThisMonth" | "margin"> & {
  ledgerTarget: number;
}): number {
  const contributed = Math.min(
    alreadyInvestedThisMonth,
    Math.max(0, ledgerTarget),
  );
  return toCents(margin - ledgerTarget + contributed);
}

/**
 * The month's recommended trade under a posture: still to buy (+) or to sell
 * (−), in whole cents.
 *
 * - Aggressive buys all the ledgers call for, even if that leaves cash short,
 *   and never sells in a month they call for a buy, even once it is made. In
 *   other months it sells only what cash needs and investments can spare: the
 *   smaller of the cash gap and the amount ahead.
 * - Balanced buys less when ahead. It sells only when the ledgers call for it,
 *   and less when behind.
 * - Conservative buys less when ahead. It sells everything ahead, and never
 *   less than the ledgers call for.
 *
 * Money already invested reduces a buy and never causes a sale by itself.
 * Without any ledgers there is nothing to be ahead of, so no posture trades.
 */
export function recommendTrade({
  alreadyInvestedThisMonth,
  cashGap,
  ledgerTarget: exactLedgerTarget,
  margin,
  posture,
}: TradeRecommendationInput): number {
  if (exactLedgerTarget === undefined) return 0;

  // Float dust must not decide whether the ledgers call for a buy or a sale.
  const ledgerTarget = toCents(exactLedgerTarget);
  const ahead = Math.max(
    0,
    amountAhead({ alreadyInvestedThisMonth, ledgerTarget, margin }),
  );
  const buyOffset = posture === Posture.Aggressive ? 0 : Math.max(0, margin);
  const buy = toCents(
    Math.max(0, ledgerTarget - buyOffset - alreadyInvestedThisMonth),
  );

  if (posture === Posture.Aggressive) {
    return ledgerTarget > 0 ? buy : 0 - Math.min(cashGap, ahead);
  }
  if (posture === Posture.Conservative) {
    return buy - Math.max(ahead, -ledgerTarget, 0);
  }
  return ledgerTarget < 0
    ? toCents(Math.min(0, ledgerTarget - Math.min(0, margin)))
    : buy;
}
