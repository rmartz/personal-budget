export const RECONCILE_BALANCE_INPUTS_COPY = {
  accountBalanceAriaLabel: ({ name }: { name: string }) =>
    `Current balance for ${name}`,
  accountsSectionHeading: "Account balances",
  emptyState: "No account balances to enter.",
  /** Bills marked paid (#1352) must already be out of the balance. */
  paidBillsHint: ({ amount }: { amount: string }) =>
    `Enter the balance after ${amount} of paid Bills.`,
} as const;
