export const INVESTMENTS_VIEW_COPY = {
  ledgersUnused:
    "No money has gone into your ledgers as of this month. Add some to see how much of your savings should be invested.",
  loadFailed: "Couldn't load your investment figures. Refresh to try again.",
  recordTradesButton: "Record trades",
  refreshFailed:
    "Couldn't refresh your figures, so they may be out of date. Reload the page to try again.",
  title: "Investments",
  titleSummary: (invested: string, numLedgers: number) =>
    `${invested} invested across ${String(numLedgers)} ${numLedgers === 1 ? "ledger" : "ledgers"}`,
} as const;

export const POSTURE_CARD_COPY = {
  change: "Change",
  done: "Done",
  postureAggressive: "Aggressive",
  postureAggressiveDescription:
    "Make the trades your ledgers call for. When your investments are ahead, keep the gain. When they're behind, buy to catch up, using only cash you have left over. Never leave yourself short of cash: if you would be, sell enough to cover it.",
  postureAggressiveSummary:
    "Trades what your ledgers ask, and buys to catch up with cash left over.",
  postureBalanced: "Balanced",
  postureBalancedDescription:
    "Make the trades your ledgers call for, and leave any gain or loss where it is. Never leave yourself short of cash: if you would be, sell enough to cover it.",
  postureBalancedSummary:
    "Trades only what your ledgers ask, whether investments are ahead or behind.",
  postureConservative: "Conservative",
  postureConservativeDescription:
    "Make the trades your ledgers call for. When your investments are ahead, sell the gain back to cash. When they're behind, don't buy to catch up. Never leave yourself short of cash: if you would be, sell enough to cover it.",
  postureConservativeSummary:
    "Trades what your ledgers ask, and sells any gain back to cash.",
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
    description:
      "Enter your cash account, card and holding balances for this month on Reconcile to see what to buy or sell.",
    title: "Enter this month's balances",
  },
  cashAccounts: {
    description:
      "Add your cash accounts on the Accounts page, then enter this month's balances on Reconcile to see what to buy or sell.",
    title: "Add a cash account",
  },
  holdings: {
    description:
      "Your ledgers hold money to invest. Add a holding below for it, then enter this month's balances on Reconcile to see what to buy or sell.",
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
  cashCovered: "You aren't short of cash.",
  cashLeft: (amount: string) =>
    `Once everything you need is set aside, you have ${amount} of cash left over.`,
  cashShort: (amount: string) => `You're ${amount} short of cash.`,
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
  noLedgers:
    "No money had gone into your ledgers by the end of the month, so there is nothing to buy or sell.",
  notAheadAfterLedgers:
    "Counting this month's ledger buys and sells, your investments aren't ahead.",
  notAheadBeforeInvesting:
    "Counting this month's ledger buys and sells, but not what you've already invested, your investments aren't ahead.",
  outcome: {
    buy: (amount: string) => `buy ${amount}`,
    hold: "there is nothing to buy or sell",
    sell: (amount: string) => `sell ${amount}`,
  },
  rule: {
    aggressiveBuy: (outcome: string) =>
      `Aggressive buys everything your ledgers ask, less anything already invested this month, so ${outcome}.`,
    aggressiveCatchUp: (outcome: string) =>
      `Aggressive makes the trades your ledgers ask, then buys to catch up, up to the cash left over, so ${outcome}.`,
    aggressiveSale: (outcome: string) =>
      `Aggressive sells only to cover cash you're short, and no more than your investments are ahead, so ${outcome}.`,
    balancedBuy: (outcome: string) =>
      `Balanced buys what your ledgers ask, less how far your investments were ahead before this month's trades and anything already invested this month, so ${outcome}.`,
    balancedNone: (outcome: string) =>
      `Balanced buys or sells only when your ledgers ask, so ${outcome}.`,
    balancedSale: (outcome: string) =>
      `Balanced sells what your ledgers ask, less how far your investments were behind before this month's trades, so ${outcome}.`,
    cashShortfall: (outcome: string) =>
      `Whatever your posture, a trade never leaves you short of cash if it can help it: it buys no more than the cash left over, or sells to cover what's short, as far as your investments allow, so ${outcome}.`,
    conservativeAhead: (outcome: string) =>
      `Conservative makes the trades your ledgers ask, then sells what your investments are ahead, so ${outcome}.`,
    conservativeBuy: (outcome: string) =>
      `Conservative buys what your ledgers ask, less how far your investments were ahead before this month's trades and anything already invested this month, then sells anything still ahead, so ${outcome}.`,
    conservativeSale: (outcome: string) =>
      `Conservative sells everything your investments are ahead, and never less than your ledgers ask, so ${outcome}.`,
    ledgersOnly: {
      aggressive: (outcome: string) =>
        `Aggressive makes the trades your ledgers ask, and buys to catch up only when your investments are behind and cash is left over, so ${outcome}.`,
      balanced: (outcome: string) =>
        `Balanced makes only the trades your ledgers ask, whether your investments are ahead or behind, so ${outcome}.`,
      conservative: (outcome: string) =>
        `Conservative makes the trades your ledgers ask, sells only when your investments are ahead, and never buys to catch up, so ${outcome}.`,
    },
  },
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
    `Current shares come from the holding balances you saved on Reconcile for ${month}.`,
  currentSourcePartial: (month: string) =>
    `Current shares come from the holding balances you saved on Reconcile for ${month}. Not every holding has a balance for that month, so the shares cover only the ones that do and aren't compared with targets.`,
  deleteButton: "Delete",
  deleteLabel: (holdingName: string) => `Delete ${holdingName}`,
  editButton: "Edit",
  editLabel: (holdingName: string) => `Edit ${holdingName}`,
  noBalance: (month: string) => `No balance saved for ${month}`,
  noHoldings:
    "No holdings yet. A holding is something your invested money is in, such as a fund or a brokerage balance. Add your first one to set how your investments should be split.",
  /** A target that counts as a different share once all targets are scaled. */
  scaledTarget: (shown: string, entered: number) =>
    `${shown} · set as ${String(entered)}%`,
  targetLabel: (percent: number) => `Target ${String(percent)}%`,
  title: "Target allocation",
  titleWithCurrent: "Current vs target allocation",
  totalNotFull: ({ total }: { total: number }) =>
    `Your targets add up to ${String(total)}%, so investments are shared in proportion to them.`,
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
  columnCash: "Cash",
  columnInvested: "Invested",
  columnLedger: "Ledger",
  columnNetBuySell: "Net buy / sell this month",
  title: "Per-ledger investment portion",
} as const;

export const MONTHLY_AGGREGATION_SUMMARY_COPY = {
  noLedgerData: "No ledger data available.",
} as const;
