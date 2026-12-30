export const RECONCILE_BALANCE_INPUTS_COPY = {
  accountBalanceAriaLabel: ({ name }: { name: string }) =>
    `Current balance for ${name}`,
  accountsSectionHeading: "Account balances",
  emptyState: "No account balances to enter.",
  enteredOn: ({ day }: { day: string }) => `Entered ${day}`,
  enteredToday: "Entered today",
  /** Bills only a mark counts as paid (#1352) must be out of the balance. */
  paidBillsHint: ({ amount }: { amount: string }) =>
    `Enter the balance after ${amount} of paid Bills.`,
  stillCorrectAriaLabel: ({ name }: { name: string }) =>
    `Still correct today: ${name}`,
  stillCorrectButton: "Still correct today",
} as const;
