export const ADD_DEPOSIT_DIALOG_COPY = {
  amountInvalidError: "Amount must be a positive number.",
  amountLabel: "Amount",
  cancelButton: "Cancel",
  dateLabel: "Date",
  /** What a deposit saved with no description is called (#1015). */
  defaultDescription: "Deposit",
  descriptionLabel: "Description",
  fullyFundedNote: (goalName: string, amount: string) =>
    `${goalName} is fully funded. All ${amount} goes to the Ledger's other Bills, Budgets and Goals.`,
  goalLabel: "For",
  overflowNote: (goalName: string, needed: string, rest: string) =>
    `${goalName} needs ${needed} more. The other ${rest} goes to the Ledger's other Bills, Budgets and Goals.`,
  submitButton: "Add deposit",
  submitError: "Failed to add deposit. Please try again.",
  submittingButton: "Adding…",
  title: "New Deposit",
  titleInLedger: ({ ledgerName }: { ledgerName: string }) =>
    `New Deposit to ${ledgerName}`,
} as const;
