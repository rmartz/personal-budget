import { Posture } from "@/lib/firebase/schema/investments";
import { saleCoveredByCash } from "@/lib/reconciliation/cash-before-sale";
import {
  lessAlreadyInCash,
  notInvestedAfter,
} from "@/lib/reconciliation/not-invested";
import {
  ledgerTradeOf,
  postureTradeOf,
  splitLead,
} from "@/lib/reconciliation/posture-trade";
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
   * What earlier months kept of a sale the Ledgers called for
   * (`keptInvestments`, #1432). Absent counts as none.
   */
  kept?: number;
  /**
   * Every holding's value was entered for the month, so what is kept is sure
   * to be there and can take the place of a buy. Absent counts as not.
   */
  keptConfirmed?: boolean;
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
 *   nobody is told to undo a trade they just made, or to repeat one. Under
 *   Conservative a sale was of its gain first (`soldAsGain`).
 * - A sale the ledgers call for is smaller by what investments are behind, down
 *   to no sale, as far as that money is in cash (#1368).
 * - Cash that would be unallocated covers what is left of that sale first, so
 *   only what it can't cover is sold (#1432). The investments kept that way
 *   are no gain in later months: Conservative leaves them, and they take the
 *   place of the next buy the ledgers call for.
 * - Postures differ only in the margin left once those trades are made.
 *   Conservative sells what investments are ahead and never buys when they
 *   are behind. Balanced holds either way. Aggressive holds when ahead and,
 *   when behind, buys the shortfall, up to the cash left over after the
 *   ledgers' own trades. What is still behind after the trade is
 *   `notInvested`, which is never unallocated.
 * - Whatever the posture, a trade never leaves cash short of what
 *   reconciliation needs: when it would, it buys less or sells enough to cover
 *   the shortfall, up to what the holdings are worth.
 * - A buy also leaves the cash scheduled for the Ledgers (#1359), down to no
 *   buy. That never adds to a sale. Conservative doesn't sell the part of a
 *   lead that is scheduled to invest.
 *
 * Without any ledgers there is nothing to be ahead of, so no posture trades.
 */
export function recommendTrade({
  alreadyInvestedThisMonth: exactInvested,
  freeCash: exactFreeCash,
  invested,
  kept: exactKept = 0,
  keptConfirmed = false,
  ledgerTarget: exactLedgerTarget,
  margin: exactMargin,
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
  const sold = toCents(soldThisMonth ?? Math.max(0, -alreadyInvestedThisMonth));
  const netSold = Math.max(0, -alreadyInvestedThisMonth);
  const leadWith = (soldOfLead: number, movedOut = 0) =>
    splitLead({
      kept: toCents(exactKept),
      lead: Math.max(0, toCents(margin - soldOfLead)),
      movedOut,
      scheduledToInvest: toCents(scheduledToInvest),
    });
  // A sale this month was of Conservative's gain first: counted against the
  // ledgers' sale, it would leave the gain to sell again in place of the
  // investments cash covers (#1432). Not net of buys: one made before an expense
  // turned the month to a sale would hide the gain sold since. `keptIn` counts
  // a past month's sales by the same rule, so change both together.
  const soldAsGain =
    posture === Posture.Conservative && ledgerTarget < 0
      ? Math.min(sold, leadWith(0).ahead)
      : 0;
  const askedTrade = ledgerTradeOf(
    ledgerTarget,
    toCents(alreadyInvestedThisMonth + soldAsGain),
  );
  // Where investments stand against the ledgers once the ledgers' trades are
  // made: the margin, plus whatever was invested this month beyond them.
  const after = toCents(
    margin + alreadyInvestedThisMonth + askedTrade - ledgerTarget,
  );
  // What was sold this month beyond a sale the ledgers call for has already
  // taken that much off the lead, so only what is left is sold (#1210). A buy
  // never adds to the lead: nobody is told to sell back what they bought.
  // What was sold and bought again only moved between holdings, so it leaves
  // what is kept alone.
  const soldOfLead = (of: number) =>
    Math.max(soldAsGain, toCents(of - Math.max(0, -ledgerTarget)));
  const { ahead, kept, leadScheduled } = leadWith(
    soldOfLead(netSold),
    toCents(soldOfLead(sold) - soldOfLead(netSold)),
  );
  const keptForBuy = Math.min(kept, Math.max(0, askedTrade));
  const buyAlreadyHeld = keptConfirmed ? keptForBuy : 0;
  const {
    behind,
    ledgerTrade: notInCash,
    saleAlreadyInCash,
  } = lessAlreadyInCash({
    behind: Math.max(0, -after),
    freeCash,
    ledgerTrade: toCents(askedTrade - buyAlreadyHeld),
  });
  const saleCovered = saleCoveredByCash({
    freeCash,
    gainSold: posture === Posture.Conservative ? ahead : 0,
    sale: Math.max(0, -notInCash),
  });
  const ledgerTrade = toCents(notInCash + saleCovered);
  const { amount: chosen, rule: chosenRule } = postureTradeOf({
    ahead,
    behind,
    freeCash,
    ledgerTrade,
    posture,
  });
  // A trade never leaves cash short: buy less, or sell to cover, as far as the
  // holdings allow.
  const affordable = affordableBuy(freeCash, scheduledDeposits);
  const short = chosen > affordable;
  const loweredByDeposits = short && affordable < freeCash;
  // No sale can raise more than the holdings are worth.
  const floor = invested > 0 ? -toCents(invested) : 0;
  const amount = Math.max(short ? affordable : chosen, floor);
  const rule: TradeRule = short ? "cashShortfall" : chosenRule;
  // A cash shortfall's sale may be of what is kept and drops the buy it would
  // fill, so what is kept or held goes unsaid.
  const isShortfallSale = rule === "cashShortfall" && amount < 0;
  const keptAfter = toCents(kept - buyAlreadyHeld);
  const notInvested = notInvestedAfter({
    alreadyInvestedThisMonth,
    amount,
    freeCash,
    ledgerTarget,
    margin,
    scheduledDeposits,
  });
  return {
    ...figures,
    ahead,
    amount,
    behind,
    ...(!isShortfallSale && buyAlreadyHeld > 0 && { buyAlreadyHeld }),
    ...(!isShortfallSale &&
      !keptConfirmed &&
      keptForBuy > 0 && { buyMayBeHeld: keptForBuy }),
    ...(!isShortfallSale &&
      posture === Posture.Conservative &&
      keptAfter > 0 && { kept: keptAfter }),
    ledgerTarget,
    ...(notInvested > 0 && { notInvested }),
    rule,
    ...(saleAlreadyInCash > 0 && { saleAlreadyInCash }),
    ...(saleCovered > 0 && { saleCovered }),
    ...(soldAsGain > 0 && { soldAsGain }),
    ...(loweredByDeposits && { scheduledDeposits: toCents(scheduledDeposits) }),
    ...(posture === Posture.Conservative &&
      leadScheduled > 0 && { scheduledToInvest: leadScheduled }),
  };
}
