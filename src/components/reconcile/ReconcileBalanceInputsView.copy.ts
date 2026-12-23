export const RECONCILE_BALANCE_INPUTS_COPY = {
  accountBalanceAriaLabel: (name: string) => `Current balance for ${name}`,
  accountsSectionHeading: "Account balances",
  emptyState: "No account balances or expense amounts to enter.",
  estimatedHint: "Estimated from the expected amount until you enter the bill.",
  estimatedMarker: "est.",
  expenseAmountAriaLabel: (name: string) => `Current amount for ${name}`,
  expensesSectionHeading: "Expense amounts",
} as const;
