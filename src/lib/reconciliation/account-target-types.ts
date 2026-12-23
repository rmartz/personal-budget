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
  /** Bills it pays: expenses and card statements, in Everyday. */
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
  /**
   * The account that settles the recommended trade, or the part of it no
   * holding names an account for.
   */
  tradeAccountId: string;
  /** The trade split by the cash account each part settles through. */
  tradeSettlements: AccountTrade[];
}

export interface AccountTargetInputs {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  expenseAmounts: Record<string, number | undefined>;
  expenses: TierExpense[];
  /** The tier targets less the cash gap (`plannedTierTargets`). */
  plannedTargets: TierTargets;
  /** The whole trade: a buy (+) leaves cash, a sale (−) adds to it. */
  recommendedInvestment: number;
  /**
   * Each holding's part of the trade and its settlement account (#1186).
   * Omitted, or for a part naming no account, it settles through the
   * inferred trade account.
   */
  tradeShares?: TradeShare[];
  /** The full tier targets (`calculateTierTargets`). */
  tierTargets: TierTargets;
}
