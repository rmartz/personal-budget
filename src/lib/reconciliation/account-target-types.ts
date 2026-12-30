import type {
  ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import type {
  TierExpense,
  TierTargets,
} from "@/lib/reconciliation/tier-targets";
import type {
  AccountTrade,
  TradeShare,
} from "@/lib/reconciliation/trade-settlements";

/** One account's share of its tier's target. */
export interface AccountTarget {
  accountId: string;
  /** The account's own float (`targetFloat`). */
  float: number;
  /**
   * What it holds beyond its float and bills: a card's pending charges in
   * Savings, the target of a tier with no accounts that it keeps, and the
   * balance it keeps above those.
   */
  holds: number;
  /** Bills it pays: Bill payments and card statements, in Everyday. */
  pays: number;
  /**
   * What the account should hold after the transfers: `float + pays + holds`,
   * less what it gives up in a cash gap.
   */
  target: number;
  /**
   * The account's tier, so a closed month can list it under its tier. Absent
   * on months closed before it was stored.
   */
  tier?: ReconciliationAccountTier;
}

export interface AccountTargetsResult {
  accountTargets: AccountTarget[];
  /** The account every transfer goes to or from. */
  primaryAccountId: string;
  /** It was worked out from the targets rather than chosen (#1212). */
  primaryInferred: boolean;
  /**
   * The account that settles the recommended trade, or the part of it no
   * holding names an account for.
   */
  tradeAccountId: string;
  /** The trade split by the cash account each part settles through. */
  tradeSettlements: AccountTrade[];
  /**
   * What each account's balance moves by before any transfer: its part of
   * the recommended trade and of the recorded trades its balance doesn't
   * include yet.
   */
  settledBeforeTransfers: AccountTrade[];
}

export interface AccountTargetInputs {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  /**
   * The Primary account the user chose (#1212). It counts only while it is an
   * Everyday account, or there is no Everyday account; otherwise, or when
   * absent, the primary is inferred.
   */
  chosenPrimaryAccountId?: string;
  expenses: TierExpense[];
  /**
   * The account to use as Primary when none is chosen, worked out by
   * `countedBills` from all the month's Bills, paid ones too (#1352), but not
   * from those due just outside it (#1360). Absent, or in another tier while
   * there is an Everyday account, the primary is inferred from the targets here.
   */
  inferredPrimaryAccountId?: string;
  /** The tier targets less the cash gap (`plannedTierTargets`). */
  plannedTargets: TierTargets;
  /** The whole trade: a buy (+) leaves cash, a sale (−) adds to it. */
  recommendedInvestment: number;
  /**
   * Trades already made whose cash `accountBalances` don't include yet
   * (`tradesSinceCashEntered`, #1210): each account's balance counts after
   * them, as after the recommended trade, but they are no part of it.
   */
  recordedTradeShares?: TradeShare[];
  /**
   * Each holding's part of the trade and its settlement account (#1186).
   * Omitted, or for a part naming no account, it settles through the
   * inferred trade account.
   */
  tradeShares?: TradeShare[];
  /** The full tier targets (`calculateTierTargets`). */
  tierTargets: TierTargets;
}
