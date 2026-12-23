export const RECONCILE_INVESTMENT_INPUTS_VIEW_COPY = {
  emptyState: "No investment holdings yet. Add them on the Investments page.",
  estimatedHint: ({ since }: { since: string }) =>
    `Estimated from the ${since} value plus trades since.`,
  estimatedMarker: "est.",
  heading: "Investment balances",
  holdingBalanceAriaLabel: (name: string) => `Current balance for ${name}`,
  unreadableState: "Your investment holdings couldn't be read.",
} as const;
