export const RECONCILE_BALANCE_INPUTS_COPY = {
  accountBalanceAriaLabel: (name: string) => `Current balance for ${name}`,
  accountsSectionHeading: "Account balances",
  emptyState: "No account balances or Bill amounts to enter.",
  estimatedHint:
    "Estimated from the expected amount until you enter this month's amount.",
  estimatedMarker: "est.",
  expenseAmountAriaLabel: (name: string) => `Current amount for ${name}`,
  expensesSectionHeading: "Bill amounts",
} as const;
