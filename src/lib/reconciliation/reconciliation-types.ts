import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import type { CardBalances } from "@/lib/firebase/schema/reconciliations";
import type { AccountTarget } from "@/lib/reconciliation/account-target-types";
import type { AccountTransfer } from "@/lib/reconciliation/account-transfers";
import type { AllocationResult } from "@/lib/reconciliation/allocation-distribution";
import type { DataCompletenessResult } from "@/lib/reconciliation/data-completeness";
import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";
import type { TradeBreakdown } from "@/lib/reconciliation/posture-recommendation";
import type { TierTargets } from "@/lib/reconciliation/tier-targets";
import type {
  TierCurrentBalances,
  TierTransfer,
} from "@/lib/reconciliation/tier-transfers";
import type {
  AccountTrade,
  TradeShare,
} from "@/lib/reconciliation/trade-settlements";

/** One ledger's figures for the month, balances as of the month's end. */
export type ReconciliationLedgerFigures = Pick<
  LedgerMonthFigures,
  "cashBalance" | "investmentBalance" | "ledgerId" | "monthlyInvestmentTarget"
>;

/** An investment holding and its target share of the portfolio. */
export type ReconciliationHolding = Pick<
  InvestmentAccount,
  "id" | "settlementAccountId" | "targetPercent"
>;

export interface ReconciliationInputs {
  /** Entered balances of the cash accounts, keyed by account id. */
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  /** Contributions already made to investment holdings this month. */
  alreadyInvestedThisMonth: number;
  /** Entered card balances, keyed by card id. Money owed, never cash. */
  cardBalances: Record<string, CardBalances | undefined>;
  cards: CreditCard[];
  /** Entered expense amounts. Not used for fixed expenses. */
  expenseAmounts: Record<string, number | undefined>;
  expenses: ReconciliationExpense[];
  /**
   * Estimated balances of the holdings (#1080), keyed by holding id: what a
   * holding with no balance entered counts at, if it has one. Absent where
   * no estimate is worked out.
   */
  estimatedHoldingBalances?: Record<string, number>;
  /** Entered actual balances of the holdings, keyed by holding id. */
  holdingBalances: Record<string, number | undefined>;
  holdings: ReconciliationHolding[];
  ledgers: ReconciliationLedgerFigures[];
  posture: Posture;
  /**
   * This month's recorded trades that `accountBalances` don't include yet
   * (`tradesSinceCashEntered`, #1210): a buy (+) has left its settlement
   * account and a sale (−) has landed in it. Absent counts as none.
   */
  tradesSinceCashEntered?: TradeShare[];
}

export interface ReconciliationResult {
  /**
   * Each cash account's share of its tier's target. Absent from months closed
   * before accounts had targets, which show tier totals only.
   */
  accountTargets?: AccountTarget[];
  /**
   * The transfers that bring each account to its target, every one to or from
   * `primaryAccountId`. Absent from months closed before them, which show
   * `tierTransfers` instead.
   */
  accountTransfers?: AccountTransfer[];
  /** Entered balances summed per cash tier. */
  cashBalances: TierCurrentBalances;
  /**
   * Cash still missing after the recommended trade, as a positive amount. The
   * tier targets less this add up to the cash available.
   */
  cashGap: number;
  /** Sum of every ledger's investment target for the month. */
  grossInvestmentTarget: number;
  /** How a recommended buy splits across holdings (empty for a sell). */
  holdingAllocations: AllocationResult[];
  /**
   * How a recommended sale splits across holdings, as positive amounts sold
   * (#1193). Absent with no sale, and from months closed before it.
   */
  holdingSales?: AllocationResult[];
  /**
   * What the holdings are worth, as entered. With `ledgerInvestedTotal` and
   * this month's contributions it makes up `investmentMargin`. Absent on
   * months closed before #1180.
   */
  holdingsTotal?: number;
  /**
   * Holdings balance less this month's contributions, minus the ledgers'
   * month-start investment portions: the market movement.
   */
  investmentMargin: number;
  /**
   * Ledger cash portions at the month's end, earmarked in long-term cash. An
   * overspent ledger counts as zero.
   */
  ledgerCash: number;
  /**
   * The ledgers' invested balances at the month's start: what the holdings
   * are compared with for `investmentMargin`. Absent on months closed before
   * #1180.
   */
  ledgerInvestedTotal?: number;
  /** The account every account transfer goes to or from. */
  primaryAccountId?: string;
  /**
   * The primary account was worked out (the highest target) rather than
   * chosen by the user. Always true until there is a setting to choose it.
   */
  primaryInferred?: boolean;
  /** Still to invest this month (+ buy) or to sell (−), after posture. */
  recommendedInvestment: number;
  /**
   * The recorded trades whose cash `cashBalances` don't include yet, net: a
   * buy (+) took cash and a sale (−) added it (#1210). Absent when none.
   */
  recordedTrades?: number;
  /** Each tier's full target, before any cash gap lowers it. */
  tierTargets: TierTargets;
  /**
   * Planned on the targets lowered by any cash gap (`plannedTierTargets`), the
   * ones the Cash tiers table shows, not on `tierTargets`.
   */
  tierTransfers: TierTransfer[];
  /**
   * The figures `recommendedInvestment` was worked out from, under the current
   * posture.
   */
  trade?: TradeBreakdown;
  /**
   * The cash account that settles the recommended trade, or any part of it no
   * holding names an account for (#1186).
   */
  tradeAccountId?: string;
  /**
   * The trade by the cash account each part settles through (#1186): a buy
   * (+) or a sale (−). Absent from months closed before it, where the whole
   * trade settles through `tradeAccountId`.
   */
  tradeSettlements?: AccountTrade[];
  /** Long-term cash beyond its floats and ledger cash; zero when there is a gap. */
  unallocatedCash: number;
}

export interface ReconciliationOutcome {
  completeness: DataCompletenessResult;
  /**
   * Variable expenses with no amount entered, counted at their expected amount
   * (`typicalAmount`).
   */
  estimatedExpenseIds: string[];
  /**
   * Holdings with no balance entered, counted at their estimate
   * (`estimatedHoldingBalances`, #1080). Absent when there are none.
   */
  estimatedHoldingIds?: string[];
  /** The ledgers hold investment money but no holdings are set up. */
  holdingsNeeded: boolean;
  /** Cards with either balance still to enter. */
  missingCardIds: string[];
  missingHoldingIds: string[];
  /**
   * Present only when there is at least one cash account, holdings exist for
   * any ledger investment money, and every account, card and holding balance
   * is entered. Expense amounts are never needed.
   */
  result: ReconciliationResult | undefined;
}
