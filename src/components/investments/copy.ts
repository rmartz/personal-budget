export const INVESTMENTS_VIEW_COPY = {
  loadFailed: "Couldn't load your investment figures. Refresh to try again.",
  noLedgers:
    "No ledgers yet. Ledgers decide how much of your savings should be invested.",
  title: "Investments",
  titleSummary: (invested: string, numLedgers: number) =>
    `${invested} invested across ${String(numLedgers)} ${numLedgers === 1 ? "ledger" : "ledgers"}`,
} as const;

export const POSTURE_CARD_COPY = {
  margin: "Margin",
  postureAggressive: "Aggressive",
  postureAggressiveDescription:
    "Always buy and sell the full amount your ledgers call for.",
  postureBalanced: "Balanced",
  postureBalancedDescription:
    "Buy less when your investments are ahead of your ledgers, and sell less when they are behind.",
  postureConservative: "Conservative",
  postureConservativeDescription:
    "Buy less when your investments are ahead of your ledgers, but always sell the full amount.",
  saveError: "Failed to save your posture. Please try again.",
  title: "Posture",
} as const;

export const RECOMMENDATION_CARD_COPY = {
  buy: (amount: string) => `Buy ${amount}`,
  buysAndSells: (buys: string, sells: string) =>
    `Ledgers: buys ${buys} · sells ${sells}`,
  hold: "Nothing to buy or sell",
  notMarginAdjusted:
    "Not adjusted for margin until investment balances are entered on Reconcile.",
  sell: (amount: string) => `Sell ${amount}`,
  title: "Recommended this month",
} as const;

export const TARGET_ALLOCATION_COPY = {
  addButton: "Add holding",
  barLabel: (accountName: string) => `${accountName} target allocation`,
  deleteButton: "Delete",
  deleteLabel: (accountName: string) => `Delete ${accountName}`,
  editButton: "Edit",
  editLabel: (accountName: string) => `Edit ${accountName}`,
  noHoldings:
    "No holdings yet. Add your first one to set how your investments should be split.",
  title: "Target allocation",
  totalNotFull: (total: number) =>
    `Targets total ${String(total)}%. Adjust your holdings until they total 100%.`,
} as const;

export const HOLDING_SPLIT_COPY = {
  columnAccount: "Account",
  columnAmount: "Buy",
  needsBalances:
    "Enter your investment account balances on Reconcile to see how this month's buy splits across accounts.",
  noBuyThisMonth: "No buy to split this month.",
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
