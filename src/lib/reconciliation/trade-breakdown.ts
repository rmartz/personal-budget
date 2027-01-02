import type { Posture } from "@/lib/firebase/schema/investments";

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
   * they call for (or, under Conservative, `soldAsGain`), what is `kept` and
   * what is scheduled to invest (#1359), and leaving out what was bought; zero
   * when not ahead.
   */
  ahead: number;
  /** As given: the month's buys less its sales, negative when more was sold. */
  alreadyInvestedThisMonth: number;
  /** Still to buy (+) or to sell (−). */
  amount: number;
  /**
   * How far investments are behind the ledgers' invested balances once the
   * ledgers' own trades are made; zero when not behind. Since #1368 it leaves
   * out `saleAlreadyInCash`. Absent on months closed before #709.
   */
  behind?: number;
  /**
   * How much of the buy the Ledgers call for was left out because investments
   * kept in an earlier month take its place (#1432). Absent when none. A step
   * of the trade (`tradeSteps`), so it is here even when the pages say nothing
   * of it (`isShortfallSale`).
   */
  buyAlreadyHeld?: number;
  /**
   * How much of the buy investments kept in an earlier month may already be
   * (#1432), when a holding with no value entered leaves that unsure. It is
   * still in the buy. Absent when none, and when a cash shortfall makes the
   * trade a sale.
   */
  buyMayBeHeld?: number;
  /** Cash missing before any trade. */
  cashGap: number;
  /** Cash left over before any trade (negative when short). Absent before #709. */
  freeCash?: number;
  /**
   * What is still kept from a sale cash covered in an earlier month (#1432)
   * and so left out of `ahead`. Only under Conservative, which would sell it.
   * Absent when a cash shortfall makes the trade a sale, which may sell it too.
   */
  kept?: number;
  /** What the ledgers call for: a buy (+) or a sale (−); absent without ledgers. */
  ledgerTarget?: number;
  /**
   * Holdings less this month's contributions, minus the ledgers' month-start
   * investment portions: ahead (+) or behind (−) before this month's trades.
   */
  margin: number;
  /**
   * What the Ledgers count as invested that the holdings still aren't worth
   * after the trade, as far as the cash left goes (#1368): kept out of
   * `unallocatedCash`. Absent when none, and on months closed before it.
   */
  notInvested?: number;
  posture: Posture;
  /** The rule that decided the trade. */
  rule: TradeRule;
  /**
   * How much of the sale the Ledgers call for was left out as already in cash,
   * because investments were behind by at least as much (#1368). Absent
   * when none, and on months closed before it, whose sale wasn't lowered.
   */
  saleAlreadyInCash?: number;
  /**
   * How much of the sale the Ledgers call for was left out because cash nobody
   * needs covers it (#1432). Absent when none, and on months closed before it.
   */
  saleCovered?: number;
  /**
   * What is scheduled for the Ledgers (#1359), only when it lowered the buy
   * (`rule` is then "cashShortfall").
   */
  scheduledDeposits?: number;
  /**
   * How much of the lead is scheduled to invest (#1359) and so left out of
   * `ahead`. Only under Conservative, which would sell it.
   */
  scheduledToInvest?: number;
  /**
   * How much of what was sold this month was the gain Conservative sells, not
   * the sale the Ledgers call for (#1432), which counts only what was sold
   * beyond it. Only under Conservative. Absent when none, and on months
   * closed before it, which counted every sale towards the Ledgers' first.
   */
  soldAsGain?: number;
}
