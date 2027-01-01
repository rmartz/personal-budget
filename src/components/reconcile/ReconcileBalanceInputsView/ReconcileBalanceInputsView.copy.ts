export const RECONCILE_BALANCE_INPUTS_COPY = {
  accountBalanceAriaLabel: ({ name }: { name: string }) =>
    `Current balance for ${name}`,
  accountsSectionHeading: "Account balances",
  emptyState: "No account balances to enter.",
  enteredOn: ({ day }: { day: string }) => `Entered ${day}`,
  enteredToday: "Entered today",
  notEntered: "Not entered yet",
  /** Bills marked paid since the balance was entered (#1384). */
  outdatedHint: ({ amount }: { amount: string }) =>
    `Out of date. Enter the balance after ${amount} of Paid Bills.`,
  /** What a screen reader hears, as several accounts can be out of date. */
  outdatedStatus: ({ amount, name }: { amount: string; name: string }) =>
    `${name}'s balance is out of date. Enter it after ${amount} of Paid Bills.`,
  /** Bills only a mark counts as paid (#1352) must be out of the balance. */
  paidBillsHint: ({ amount }: { amount: string }) =>
    `Enter the balance after ${amount} of Paid Bills.`,
  stillCorrectAriaLabel: ({ name }: { name: string }) =>
    `Still correct today: ${name}`,
  stillCorrectButton: "Still correct today",
} as const;
