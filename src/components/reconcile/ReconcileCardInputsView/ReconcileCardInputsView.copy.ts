export const RECONCILE_CARD_INPUTS_VIEW_COPY = {
  assumedTotalHint: "No total entered, so the statement balance is used.",
  assumedTotalMarker: "est.",
  heading: "Credit cards",
  hint: "Statement is what's due now and Total is everything you owe.",
  statementBalanceAriaLabel: (name: string) => `Statement balance for ${name}`,
  statementBalanceLabel: "Statement balance",
  totalBalanceAriaLabel: (name: string) => `Total balance for ${name}`,
  totalBalanceLabel: "Total balance",
} as const;
