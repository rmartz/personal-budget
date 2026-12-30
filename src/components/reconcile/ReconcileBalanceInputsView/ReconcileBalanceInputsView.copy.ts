export const RECONCILE_BALANCE_INPUTS_COPY = {
  accountBalanceAriaLabel: ({ name }: { name: string }) =>
    `Current balance for ${name}`,
  accountsSectionHeading: "Account balances",
  emptyState: "No account balances to enter.",
} as const;
