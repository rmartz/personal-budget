export const RECONCILE_INVESTMENT_INPUTS_VIEW_COPY = {
  emptyState: "No investment holdings yet. Add them on the Investments page.",
  enteredBeforeTradesHint:
    "Entered before trades were recorded. Record this month's trades on the Investments page to replace it.",
  estimatedHint: ({ since }: { since: string }) =>
    `No balance entered yet, so it counts at the value you entered on ${since} plus the trades recorded since. Enter the balance to replace it.`,
  estimatedMarker: "est.",
  heading: "Investment balances",
  holdingBalanceAriaLabel: (name: string) => `Current balance for ${name}`,
  netBought: ({ amount }: { amount: string }) => `${amount} bought`,
  netSold: ({ amount }: { amount: string }) => `${amount} sold`,
  noTrades: "None recorded",
  recordTradesLink: "Record trades on the Investments page",
  tradedLabel: "Traded this month",
  unreadableState: "Your investment holdings couldn't be read.",
} as const;
