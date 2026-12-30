import { Posture } from "@/lib/firebase/schema/investments";
import { affordableBuy } from "@/lib/reconciliation/scheduled-deposits";
import { toCents } from "@/lib/reconciliation/to-cents";

export interface TradeRecommendationInput {
  /**
   * What was already traded this month: its buys less its sales, negative
   * when more was sold (#1080). Months before recorded trades only ever had
   * buys here.
   */
  alreadyInvestedThisMonth: number;
  /**
   * Cash left over once reconciliation has everything it needs, before any
   * trade: the unallocated cash, or minus the cash missing when short.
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
 * Which rule decided a trade; see `recommendTrade`. `aggressiveBuy`,
 * `aggressiveSale`, the `balanced` rules, `conservativeBuy` and
 * `conservativeSale` are the rules before #709, kept so the closed months that
 * recorded them still read.
 */
export const TRADE_RULES = [
  "aggressiveBuy",
  "aggressiveCatchUp",
  "aggressiveSale",
  "balancedBuy",
  "balancedNone",
  "balancedSale",
  "cashShortfall",
  "conservativeAhead",
  "conservativeBuy",
  "conservativeSale",
  "ledgersOnly",
  "noLedgers",
] as const;

export type TradeRule = (typeof TRADE_RULES)[number];

/** Only a trade with no ledgers, or none used, has no ledger target. */
export function ruleMatchesLedgers({
  ledgerTarget,
  rule,
}: Pick<TradeBreakdown, "ledgerTarget" | "rule">): boolean {
  return (ledgerTarget === undefined) === (rule === "noLedgers");
}

/**
 * A month's recommended trade and the figures it was worked out from, in whole
 * cents, so the trade can be explained with the calculation's own numbers.
 */
export interface TradeBreakdown {
  /**
   * How far investments are ahead of the ledgers' invested balances once the
   * ledgers' own trades are made, less what was sold this month beyond a sale
   * they call for and what is scheduled to invest (#1359), and leaving out
   * what was bought; zero when not ahead.
   */
  ahead: number;
  /** As given: the month's buys less its sales, negative when more was sold. */
  alreadyInvestedThisMonth: number;
  /** Still to buy (+) or to sell (−). */
  amount: number;
  /**
   * How far investments are behind the ledgers' invested balances once the
   * ledgers' own trades are made; zero when not behind. Absent on months
   * closed before #709.
   */
  behind?: number;
  /** Cash missing before any trade. */
  cashGap: number;
  /** Cash left over before any trade (negative when short). Absent before #709. */
  freeCash?: number;
  /** What the ledgers call for: a buy (+) or a sale (−); absent without ledgers. */
  ledgerTarget?: number;
  /**
   * Holdings less this month's contributions, minus the ledgers' month-start
   * investment portions: ahead (+) or behind (−) before this month's trades.
   */
  margin: number;
  posture: Posture;
  /** The rule that decided the trade. */
  rule: TradeRule;
  /**
   * What is scheduled for the Ledgers (#1359), only when it lowered the buy
   * (`rule` is then "cashShortfall").
   */
  scheduledDeposits?: number;
  /**
   * How much of the lead is scheduled to invest (#1359), so Conservative
   * doesn't sell it. Only when it lowered that sale.
   */
  scheduledToInvest?: number;
}

/**
 * The month's recommended trade under a posture: still to buy (+) or to sell
 * (−), in whole cents, with the figures behind it (#709).
 *
 * - Every posture makes the trades the ledgers call for, less what was
 *   already traded this month in the same direction (`ledgerTradeOf`):
 *   nobody is told to undo a trade they just made, or to repeat one.
 * - Postures differ only in the margin left once those trades are made.
 *   Conservative sells what investments are ahead and never buys when they
 *   are behind. Balanced holds either way. Aggressive holds when ahead and,
 *   when behind, buys the shortfall, up to the cash left over after the
 *   ledgers' own trades.
 * - Whatever the posture, a trade never leaves cash short of what
 *   reconciliation needs: when it would, it buys less or sells enough to cover
 *   the shortfall, up to what the holdings are worth.
 * - A buy also leaves the cash scheduled for the Ledgers (#1359), down to no
 *   buy. That never adds to a sale. Conservative
 *   doesn't sell the part of a lead that is scheduled to invest.
 *
 * Without any ledgers there is nothing to be ahead of, so no posture trades.
 */
export function recommendTrade({
  alreadyInvestedThisMonth: exactInvested,
  freeCash: exactFreeCash,
  invested,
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
  const ledgerTrade = ledgerTradeOf(ledgerTarget, alreadyInvestedThisMonth);
  // Where investments stand against the ledgers once the ledgers' trades are
  // made: the margin, plus whatever was invested this month beyond them.
  const after = toCents(
    margin + alreadyInvestedThisMonth + ledgerTrade - ledgerTarget,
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
  const behind = Math.max(0, -after);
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
  return {
    ...figures,
    ahead,
    amount,
    behind,
    ledgerTarget,
    rule,
    ...(loweredByDeposits && { scheduledDeposits: toCents(scheduledDeposits) }),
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
  /** The ledgers' trades: see `ledgerTradeOf`. */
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
