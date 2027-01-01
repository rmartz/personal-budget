import { Posture } from "@/lib/firebase/schema/investments";
import {
  lessAlreadyInCash,
  notInvestedAfter,
} from "@/lib/reconciliation/not-invested";
import { affordableBuy } from "@/lib/reconciliation/scheduled-deposits";
import { toCents } from "@/lib/reconciliation/to-cents";
import type {
  TradeBreakdown,
  TradeRule,
} from "@/lib/reconciliation/trade-breakdown";

export interface TradeRecommendationInput {
  /**
   * What was already traded this month: its buys less its sales, negative
   * when more was sold (#1080). Months before recorded trades only ever had
   * buys here.
   */
  alreadyInvestedThisMonth: number;
  /**
   * Cash left over once reconciliation has everything it needs, before any
   * trade and before `scheduledDeposits` come off it, or minus the cash missing
   * when short.
   */
  freeCash: number;
  /** What the holdings are worth now, the most a sale can raise. */
  invested: number;
  /**
   * What the ledgers call for this month: a buy (+) or a sale (−). Undefined
   * when there are no ledgers, or none has been used (`getMonthLedgerFigures`).
   */
  ledgerTarget: number | undefined;
  /**
   * Holdings less this month's contributions, minus the ledgers' month-start
   * investment portions: the market movement.
   */
  margin: number;
  /**
   * What the Bills due just outside the month need beyond what their Ledgers
   * hold (#1360): a buy leaves that much cash too. It never adds to a sale.
   * Absent counts as none.
   */
  nearbyBills?: number;
  posture: Posture;
  /**
   * What is still scheduled for the Ledgers this month (#1359): a buy leaves
   * that much cash. It never adds to a sale. Absent counts as none.
   */
  scheduledDeposits?: number;
  /**
   * The part of `scheduledDeposits` that is to invest. Investments that are
   * ahead by it are only early, so it comes off the lead (#1359).
   */
  scheduledToInvest?: number;
  /**
   * What this month's recorded trades sold, in all (#1210), so a sale already
   * made comes off the lead a Conservative posture sells. Absent counts as
   * the net sale in `alreadyInvestedThisMonth`, if any.
   */
  soldThisMonth?: number;
}

/**
 * The month's recommended trade under a posture: still to buy (+) or to sell
 * (−), in whole cents, with the figures behind it (#709).
 *
 * - Every posture makes the trades the ledgers call for, less what was
 *   already traded this month in the same direction (`ledgerTradeOf`):
 *   nobody is told to undo a trade they just made, or to repeat one.
 * - A sale the ledgers call for is smaller by what investments are behind, down
 *   to no sale, as far as that money is in cash (#1368).
 * - Postures differ only in the margin left once those trades are made.
 *   Conservative sells what investments are ahead and never buys when they
 *   are behind. Balanced holds either way. Aggressive holds when ahead and,
 *   when behind, buys the shortfall, up to the cash left over after the
 *   ledgers' own trades. What is still behind after the trade is
 *   `notInvested`, which is never unallocated.
 * - Whatever the posture, a trade never leaves cash short of what
 *   reconciliation needs: when it would, it buys less or sells enough to cover
 *   the shortfall, up to what the holdings are worth.
 * - A buy also leaves the cash scheduled for the Ledgers (#1359) and for Bills
 *   due just outside the month (#1360), down to no buy. That never adds to a
 *   sale. Conservative doesn't sell the part of a lead that is scheduled to
 *   invest.
 *
 * Without any ledgers there is nothing to be ahead of, so no posture trades.
 */
export function recommendTrade({
  alreadyInvestedThisMonth: exactInvested,
  freeCash: exactFreeCash,
  invested,
  ledgerTarget: exactLedgerTarget,
  margin: exactMargin,
  nearbyBills = 0,
  posture,
  scheduledDeposits = 0,
  scheduledToInvest = 0,
  soldThisMonth,
}: TradeRecommendationInput): TradeBreakdown {
  const alreadyInvestedThisMonth = toCents(exactInvested);
  const freeCash = toCents(exactFreeCash);
  const margin = toCents(exactMargin);
  const figures = {
    alreadyInvestedThisMonth,
    cashGap: Math.max(0, -freeCash),
    freeCash,
    margin,
    posture,
  };
  if (exactLedgerTarget === undefined) {
    return { ...figures, ahead: 0, amount: 0, behind: 0, rule: "noLedgers" };
  }
  // Float dust must not decide whether the ledgers call for a buy or a sale.
  const ledgerTarget = toCents(exactLedgerTarget);
  const askedTrade = ledgerTradeOf(ledgerTarget, alreadyInvestedThisMonth);
  // Where investments stand against the ledgers once the ledgers' trades are
  // made: the margin, plus whatever was invested this month beyond them.
  const after = toCents(
    margin + alreadyInvestedThisMonth + askedTrade - ledgerTarget,
  );
  // What was sold this month beyond a sale the ledgers call for has already
  // taken that much off the lead, so only what is left is sold (#1210). A buy
  // never adds to the lead: nobody is told to sell back what they bought.
  const sold = toCents(soldThisMonth ?? Math.max(0, -alreadyInvestedThisMonth));
  const soldBeyondLedgers = Math.max(
    0,
    toCents(sold - Math.max(0, -ledgerTarget)),
  );
  const lead = Math.max(0, toCents(margin - soldBeyondLedgers));
  const leadScheduled = Math.min(lead, toCents(scheduledToInvest));
  const ahead = toCents(lead - leadScheduled);
  const { behind, ledgerTrade, saleAlreadyInCash } = lessAlreadyInCash({
    behind: Math.max(0, -after),
    freeCash,
    ledgerTrade: askedTrade,
  });
  const { amount: chosen, rule: chosenRule } = postureTradeOf({
    ahead,
    behind,
    freeCash,
    ledgerTrade,
    posture,
  });
  // A trade never leaves cash short: buy less, or sell to cover, as far as the
  // holdings allow.
  const affordable = affordableBuy(freeCash, scheduledDeposits + nearbyBills);
  const short = chosen > affordable;
  const loweredBySetAside = short && affordable < freeCash;
  // No sale can raise more than the holdings are worth.
  const floor = invested > 0 ? -toCents(invested) : 0;
  const amount = Math.max(short ? affordable : chosen, floor);
  const rule: TradeRule = short ? "cashShortfall" : chosenRule;
  const notInvested = notInvestedAfter({
    alreadyInvestedThisMonth,
    amount,
    freeCash,
    ledgerTarget,
    margin,
    nearbyBills,
    scheduledDeposits,
  });
  return {
    ...figures,
    ahead,
    amount,
    behind,
    ledgerTarget,
    ...(notInvested > 0 && { notInvested }),
    rule,
    ...(loweredBySetAside &&
      nearbyBills > 0 && { nearbyBills: toCents(nearbyBills) }),
    ...(loweredBySetAside &&
      scheduledDeposits > 0 && {
        scheduledDeposits: toCents(scheduledDeposits),
      }),
    ...(saleAlreadyInCash > 0 && { saleAlreadyInCash }),
    ...(posture === Posture.Conservative &&
      leadScheduled > 0 && { scheduledToInvest: leadScheduled }),
  };
}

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
  /** The ledgers' trades, a sale less what is already in cash. */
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
