export const INVESTMENTS_VIEW_COPY = {
  ledgersUnused: "No money has gone into your Ledgers yet.",
  loadFailed: "Couldn't load your investment figures. Refresh to try again.",
  recordTradesButton: "Record trades",
  refreshFailed: "Couldn't refresh your figures. Reload the page to try again.",
  scheduledDeposits: ({ amount }: { amount: string }) =>
    `${amount} is scheduled for your Ledgers. It counts once you enter balances on or after the deposit dates.`,
  tagline:
    "What to buy or sell this month, from your Ledgers and your Posture.",
  title: "Investments",
  titleSummary: (invested: string, numLedgers: number) =>
    `${invested} invested across ${String(numLedgers)} ${numLedgers === 1 ? "ledger" : "ledgers"}`,
} as const;

export const POSTURE_CARD_COPY = {
  cashFirstNote: "A cash shortfall always comes first, whatever the Posture.",
  change: "Change",
  done: "Done",
  postureAggressive: "Aggressive",
  postureAggressiveSummary:
    "Trades what your Ledgers ask and buys back losses with spare cash.",
  postureBalanced: "Balanced",
  postureBalancedSummary: "Trades only what your Ledgers ask.",
  postureConservative: "Conservative",
  postureConservativeSummary:
    "Trades what your Ledgers ask and sells any gain.",
  saveError: "Failed to save your posture. Please try again.",
  title: "Posture",
} as const;

export const RECOMMENDATION_CARD_COPY = {
  buy: (amount: string) => `Buy ${amount}`,
  buysAndSells: (buys: string, sells: string) =>
    `Ledgers: buys ${buys} · sells ${sells}`,
  hold: "Nothing to buy or sell",
  holdAfterTrades: "Nothing more to buy or sell",
  sell: (amount: string) => `Sell ${amount}`,
  title: "Recommended this month",
} as const;

export const MISSING_INPUTS_CARD_COPY = {
  balances: {
    description: "Enter them on Reconcile.",
    title: "Enter this month's balances",
  },
  cashAccounts: {
    description: "Add one on the Accounts page.",
    title: "Add a cash account",
  },
  holdings: {
    description: "Your Ledgers hold money to invest. Add a Holding below.",
    title: "Add a holding",
  },
} as const;

/**
 * Explains the month's trade one sentence at a time: what the ledgers ask, where
 * investments stand, then the posture's rule and what it leads to.
 */
export const TRADE_EXPLANATION_COPY = {
  aheadAfterLedgers: (amount: string) =>
    `Counting this month's ledger buys and sells, your investments are ${amount} ahead.`,
  aheadBeforeInvesting: (amount: string) =>
    `Counting this month's ledger buys and sells, but not what you've already invested, your investments are ${amount} ahead.`,
  alreadyInvested: (amount: string) =>
    `You've already invested ${amount} this month.`,
  alreadySold: (amount: string) =>
    `You've already sold ${amount} of your investments this month.`,
  behindAfterLedgers: (amount: string) =>
    `Counting this month's ledger buys and sells, your investments are ${amount} behind.`,
  buyAlreadyHeld: ({ amount }: { amount: string }) =>
    `${amount} of what your Ledgers ask to buy is already held.`,
  buyMayBeHeld: ({ amount }: { amount: string }) =>
    `Up to ${amount} of what your Ledgers ask to buy may already be held. Enter every Holding's balance to count it.`,
  cashCovered: "You aren't short of cash.",
  cashLeft: (amount: string) =>
    `Once everything you need is set aside, you have ${amount} of cash left over.`,
  cashShort: (amount: string) => `You're ${amount} short of cash.`,
  kept: ({ amount }: { amount: string }) =>
    `${amount} of your Investments stays invested because cash covered an earlier sale.`,
  leadScheduled: ({ amount }: { amount: string }) =>
    `${amount} of any gain is scheduled for your Ledgers so it isn't sold.`,
  ledgersBuy: (amount: string) =>
    `Altogether, your ledgers ask to buy ${amount} this month.`,
  ledgersNone: "Altogether, your ledgers ask for no buys or sells this month.",
  ledgersSell: (amount: string) =>
    `Altogether, your ledgers ask to sell ${amount} this month.`,
  marginAhead: (amount: string) =>
    `Before this month's trades, your investments were ${amount} ahead of your ledgers' invested balances.`,
  marginBehind: (amount: string) =>
    `Before this month's trades, your investments were ${amount} behind your ledgers' invested balances.`,
  marginEven:
    "Before this month's trades, your investments matched your ledgers' invested balances.",
  noLedgers: "No money in your Ledgers counted toward this month.",
  notAheadAfterLedgers:
    "Counting this month's ledger buys and sells, your investments aren't ahead.",
  notAheadBeforeInvesting:
    "Counting this month's ledger buys and sells, but not what you've already invested, your investments aren't ahead.",
  notInvested: ({ amount }: { amount: string }) =>
    `${amount} of your cash is Ledger money not invested.`,
  outcome: {
    buy: (amount: string) => `buy ${amount}`,
    hold: "there is nothing to buy or sell",
    sell: (amount: string) => `sell ${amount}`,
  },
  rule: {
    aggressiveBuy: (outcome: string) =>
      `Aggressive buys what your Ledgers ask, so ${outcome}.`,
    aggressiveCatchUp: (outcome: string) =>
      `Aggressive buys back losses with spare cash, so ${outcome}.`,
    aggressiveSale: (outcome: string) =>
      `Aggressive sells only to cover a cash shortfall, so ${outcome}.`,
    balancedBuy: (outcome: string) =>
      `Balanced buys what your Ledgers ask less any gain, so ${outcome}.`,
    balancedNone: (outcome: string) =>
      `Balanced trades only when your Ledgers ask, so ${outcome}.`,
    balancedSale: (outcome: string) =>
      `Balanced sells what your Ledgers ask less any loss, so ${outcome}.`,
    cashShortfall: (outcome: string) => `Cash needs come first, so ${outcome}.`,
    conservativeAhead: (outcome: string) =>
      `Conservative sells any gain, so ${outcome}.`,
    conservativeBuy: (outcome: string) =>
      `Conservative buys what your Ledgers ask less any gain, so ${outcome}.`,
    conservativeSale: (outcome: string) =>
      `Conservative sells any gain and at least what your Ledgers ask, so ${outcome}.`,
    ledgersOnly: {
      aggressive: (outcome: string) =>
        `Aggressive trades what your Ledgers ask and buys back losses with spare cash, so ${outcome}.`,
      balanced: (outcome: string) =>
        `Balanced trades only what your Ledgers ask, so ${outcome}.`,
      conservative: (outcome: string) =>
        `Conservative trades what your Ledgers ask and sells any gain, so ${outcome}.`,
    },
  },
  saleAlreadyInCash: ({ amount }: { amount: string }) =>
    `${amount} of what your Ledgers ask to sell is already in cash.`,
  saleCovered: ({ amount }: { amount: string }) =>
    `Cash covers ${amount} of what your Ledgers ask to sell.`,
  scheduledDeposits: ({ amount }: { amount: string }) =>
    `${amount} is scheduled for your Ledgers.`,
} as const;

export const TARGET_ALLOCATION_COPY = {
  addButton: "Add holding",
  barLabel: (holdingName: string) => `${holdingName} target allocation`,
  current: (percent: number, deviation: number) =>
    `Now ${String(percent)}% · ${
      deviation === 0
        ? "on target"
        : `${String(Math.abs(deviation))} pts ${deviation > 0 ? "over" : "under"} target`
    }`,
  currentBarLabel: (holdingName: string) => `${holdingName} current allocation`,
  currentOnly: (percent: number) => `Now ${String(percent)}%`,
  currentSource: (month: string) =>
    `From the Holding balances on Reconcile for ${month}.`,
  currentSourcePartial: (month: string) =>
    `From the Holding balances on Reconcile for ${month}. Some Holdings have none, so targets aren't compared.`,
  deleteButton: "Delete",
  deleteLabel: (holdingName: string) => `Delete ${holdingName}`,
  editButton: "Edit",
  editLabel: (holdingName: string) => `Edit ${holdingName}`,
  noBalance: (month: string) => `No balance saved for ${month}`,
  noHoldings:
    "No Holdings yet. Add a fund or brokerage balance your Investments are in.",
  /** A target that counts as a different share once all targets are scaled. */
  scaledTarget: (shown: string, entered: number) =>
    `${shown} · set as ${String(entered)}%`,
  targetLabel: (percent: number) => `Target ${String(percent)}%`,
  title: "Target allocation",
  titleWithCurrent: "Current vs target allocation",
  totalNotFull: ({ total }: { total: number }) =>
    `Targets add up to ${String(total)}%, so they're scaled to 100%.`,
  totalZero: "Set a target on a holding to allocate your investments.",
  /** Record before this month has a value, Update once it has one. */
  valueActionButton: ({ isRecorded }: { isRecorded: boolean }) =>
    isRecorded ? "Update value" : "Record value",
  valueActionLabel: ({
    isRecorded,
    name,
  }: {
    isRecorded: boolean;
    name: string;
  }) => (isRecorded ? `Update value of ${name}` : `Record value of ${name}`),
  valueDialogTitle: ({
    isRecorded,
    name,
  }: {
    isRecorded: boolean;
    name: string;
  }) => (isRecorded ? `Update ${name} value` : `Record ${name} value`),
  valueLabel: "Current value",
} as const;

export const HOLDING_SPLIT_COPY = {
  columnAmount: "Buy",
  columnHolding: "Holding",
  noBuyThisMonth: "No buy to split this month.",
  noTargets: "Set your holdings' targets to see how this buy splits.",
  title: "This month's split",
} as const;

export const LEDGER_INVESTMENT_TABLE_COPY = {
  billsNote: "Counts all of this month's Bills.",
  columnInvested: "Invested",
  columnLedger: "Ledger",
  columnNetBuySell: "Net buy / sell this month",
  title: "Per-ledger investment portion",
} as const;

export const MONTHLY_AGGREGATION_SUMMARY_COPY = {
  noLedgerData: "No ledger data available.",
} as const;
