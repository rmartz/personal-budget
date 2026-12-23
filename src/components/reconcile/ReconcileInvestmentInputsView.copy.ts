export const RECONCILE_INVESTMENT_INPUTS_VIEW_COPY = {
  emptyState: "No investment holdings yet. Add them on the Investments page.",
  estimatedHint: ({ since }: { since: string }) =>
    `No balance entered yet, so it counts at the value you entered on ${since} plus the trades recorded since. Enter the balance to replace it.`,
  estimatedMarker: "est.",
  heading: "Investment balances",
  holdingBalanceAriaLabel: (name: string) => `Current balance for ${name}`,
  unreadableState: "Your investment holdings couldn't be read.",
} as const;
