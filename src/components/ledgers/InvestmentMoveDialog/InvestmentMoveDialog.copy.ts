export const INVESTMENT_MOVE_DIALOG_COPY = {
  amountInvalidError: "Amount must be a positive number.",
  amountLabel: "Amount",
  /** Warns, without blocking, that a move is for more than is available. */
  amountOverAvailableToCash: ({ available }: { available: string }) =>
    `That's more than the ${available} available. You can still move it, but this ledger's investments will go below zero.`,
  amountOverAvailableToInvestments: ({ available }: { available: string }) =>
    `That's more than the ${available} available. You can still move it, but this ledger's cash will go below zero.`,
  amountRequiredError: "Amount is required.",
  available: (amount: string) => `${amount} available to move on this date.`,
  cancelButton: "Cancel",
  dateLabel: "Date",
  dateRequiredError: "Date is required.",
  /** What a move saved with no description is called, by direction. */
  defaultDescriptionToCash: "Moved to cash",
  defaultDescriptionToInvestments: "Moved to investments",
  descriptionLabel: "Description",
  directionLabel: "Direction",
  directionToCash: "Investments to cash",
  directionToInvestments: "Cash to investments",
  /** The dialog editing a saved move (#1154). */
  editSubmitButton: "Save changes",
  editSubmitError: "Failed to save the move. Please try again.",
  editSubmittingButton: "Saving…",
  editTitle: "Edit Move Between Cash and Investments",
  hint: "This changes how much of the ledger is cash and how much is invested, not its total. It isn't a deposit or an expense, and Reconcile shows it as a buy or a sale.",
  submitButton: "Move money",
  submitError: "Failed to move money. Please try again.",
  submittingButton: "Moving…",
  title: "Move Between Cash and Investments",
} as const;
