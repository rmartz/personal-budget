import type { CalendarDay } from "@/lib/calendar-day";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type {
  BillPaidMark,
  CardBalances,
} from "@/lib/firebase/schema/reconciliations";
import type { AccountTarget } from "@/lib/reconciliation/account-target-types";
import type { AccountTransfer } from "@/lib/reconciliation/account-transfers";
import type { AllocationResult } from "@/lib/reconciliation/allocation-distribution";
import type {
  LedgerBillPayment,
  NearbyBillPayment,
} from "@/lib/reconciliation/bill-payments";
import type { DataCompletenessResult } from "@/lib/reconciliation/data-completeness";
import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";
import type {
  RecordedHoldingTrade,
  RecordedTradeCash,
} from "@/lib/reconciliation/recorded-trade-cash";
import type { TierTargets } from "@/lib/reconciliation/tier-targets";
import type {
  TierCurrentBalances,
  TierTransfer,
} from "@/lib/reconciliation/tier-transfers";
import type { TradeBreakdown } from "@/lib/reconciliation/trade-breakdown";
import type { AccountTrade } from "@/lib/reconciliation/trade-settlements";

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
  /**
   * The Primary account chosen on Accounts (#1212); absent, it is inferred
   * (`calculateAccountTargets`).
   */
  chosenPrimaryAccountId?: string;
  /**
   * The Bills' payments of the month, card-charged ones left out. Everyday
   * holds each until it counts as paid and its money is out of the balances
   * (`heldPayments`), and `ledgers` count them all as paid (#1291).
   */
  billPayments: LedgerBillPayment[];
  /**
   * The Bill payments from before the month that it holds, with what their
   * Ledgers' cash covers (`LedgerCounts`, #1360). Absent counts as none.
   */
  earlyBills?: Record<string, number>;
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
  /**
   * The Bill payments due around the month (#1360). Everyday holds those of the
   * next month's first days, and those from before the month in `earlyBills`
   * (`countedBills`).
   */
  nearbyBillPayments: NearbyBillPayment[];
  /**
   * The user's corrections to which Bill payments count as paid (#1352), by
   * transaction id. One with none, or one that has lapsed, goes by
   * `cashEnteredOn`. One for a payment the month neither has nor holds does
   * nothing. Absent counts as none.
   */
  paidBillPayments?: Record<string, BillPaidMark | undefined>;
  posture: Posture;
  /**
   * When each cash account's balance was last written, by account id
   * (#1210). With `recordedTradesThisMonth`, it says which trades the
   * balances don't include yet (`tradesSinceCashEntered`). Absent counts as
   * every trade being in them.
   */
  cashEnteredAt?: Record<string, Date>;
  /**
   * The calendar day each cash account's balance was entered, by account id
   * (#1352): a Bill payment dated before it has left that balance. Absent
   * counts as none having left.
   */
  cashEnteredOn?: Record<string, CalendarDay>;
  /**
   * When each holding's balance was last written, by holding id (#1210): an
   * entered balance counts the holding's trades recorded since
   * (`holdingsAfterRecorded`). Absent counts as every trade being in them.
   */
  holdingEnteredAt?: Record<string, Date>;
  /** The month's recorded trades, as their cash moves. Absent counts as none. */
  recordedTradesThisMonth?: RecordedTradeCash[];
  /**
   * What the scheduled deposits add to each Ledger's cash, by its id (#1360),
   * so one that pays for a nearby Bill isn't counted twice.
   */
  scheduledCash?: Record<string, number>;
  /**
   * What is still scheduled for the Ledgers through the month's end, which
   * `ledgers` don't count yet (`ledgerCounts`, #1359). It lowers a buy
   * and the unallocated cash. Absent counts as none.
   */
  scheduledDeposits?: number;
  /**
   * The part of `scheduledDeposits` that is to invest. A Conservative sale
   * leaves that much of the lead.
   */
  scheduledToInvest?: number;
  /**
   * What the month's recorded trades sold, in all (#1210). Absent counts as
   * the net sale in `alreadyInvestedThisMonth`, if any.
   */
  soldThisMonth?: number;
}

/** Deposits still scheduled for the Ledgers, against the cash there is. */
export interface ScheduledDeposits {
  amount: number;
  /** The part of `amount` the accounts' cash doesn't cover, 0 when it covers all. */
  notCovered: number;
}

/** The Bill payments due just outside the month, and the cash there is. */
export interface NearbyBills {
  /** What Everyday holds for each payment it still holds (`isHeld`). */
  held: NearbyHold[];
  /**
   * What their Ledgers have invested of the rest, which this month doesn't
   * sell. Absent when none is.
   */
  invested?: number;
  /** What nothing covers: not cash, nor what the Ledgers have invested. */
  notCovered: number;
}

/** What Everyday holds for a nearby payment: its whole amount, or less. */
export interface NearbyHold {
  amount: number;
  /** The payment's transaction id. */
  id: string;
  /** What its Ledger has invested of the rest. Absent when none is. */
  invested?: number;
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
   * Ledger cash portions at the month's end, earmarked in long-term cash, each
   * less its Bill payments of the month (since #1291) and those due just
   * outside it (since #1360), which Everyday holds or counts as paid. A ledger
   * with less than those, or overspent, counts as zero.
   */
  ledgerCash: number;
  /**
   * The ledgers' invested balances at the month's start: what the holdings
   * are compared with for `investmentMargin`. Absent on months closed before
   * #1180.
   */
  ledgerInvestedTotal?: number;
  /**
   * The Bill payments due just outside the month that Everyday still holds
   * (`isHeld`, #1360). Absent when there are none, and from months closed before it.
   */
  nearbyBills?: NearbyBills;
  /** The account every account transfer goes to or from. */
  primaryAccountId?: string;
  /**
   * The primary account was worked out (`countedBills`) rather than chosen by
   * the user.
   */
  primaryInferred?: boolean;
  /** Still to invest this month (+ buy) or to sell (−), after posture. */
  recommendedInvestment: number;
  /**
   * The trades recorded since a holding's balance was entered, net by
   * holding (#1210): its balance counts after them. Absent when none.
   */
  recordedHoldingTrades?: RecordedHoldingTrade[];
  /**
   * The recorded trades whose cash `cashBalances` don't include yet, by the
   * account each settled through (#1210): a buy (+) took cash from it and a
   * sale (−) added to it. Absent when none.
   */
  recordedSettlements?: AccountTrade[];
  /**
   * What is scheduled for the Ledgers through the month's end (#1359), less
   * what of it pays for a nearby Bill (#1360), taken off `unallocatedCash`, and
   * the part of it (`notCovered`) the accounts' cash doesn't cover. Absent when
   * nothing is, and from months closed before it.
   */
  scheduledDeposits?: ScheduledDeposits;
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
  /**
   * Long-term cash beyond its floats, ledger cash, what is scheduled for the
   * Ledgers (`scheduledDeposits`) and their money not invested
   * (`trade.notInvested`, #1368); zero when there is a gap.
   */
  unallocatedCash: number;
}

export interface ReconciliationOutcome {
  completeness: DataCompletenessResult;
  /**
   * The held Bill payments still at their Bill's estimate, by transaction id
   * (`heldPayments`). In a month closed before #1291, the ids
   * of the varying expenses that counted at their expected amount.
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
   * is entered. Bill payments never hold it back.
   */
  result: ReconciliationResult | undefined;
}
