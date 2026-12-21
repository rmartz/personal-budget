export const ADD_DEPOSIT_DIALOG_COPY = {
  amountInvalidError: "Amount must be a positive number.",
  amountLabel: "Amount",
  amountPlaceholder: "0.00",
  amountRequiredError: "Amount is required.",
  cancelButton: "Cancel",
  dateLabel: "Date",
  /** What a deposit saved with no description is called (#1015). */
  defaultDescription: "Deposit",
  descriptionLabel: "Description",
  fullyFundedNote: (goalName: string, amount: string) =>
    `${goalName} is fully funded. All ${amount} goes to this ledger's other goals, by priority.`,
  goalLabel: "For",
  overflowNote: (goalName: string, needed: string, rest: string) =>
    `${goalName} needs ${needed} more. The other ${rest} goes to this ledger's other goals, by priority.`,
  submitButton: "Add deposit",
  submitError: "Failed to add deposit. Please try again.",
  submittingButton: "Adding…",
  title: "Add Deposit",
} as const;
