export const INVESTMENT_MOVE_DIALOG_COPY = {
  amountInvalidError: "Amount must be a positive number.",
  amountLabel: "Amount",
  amountRequiredError: "Amount is required.",
  amountTooMuchError: (limit: string) =>
    `That's more than there is to move. You can move up to ${limit}.`,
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
  hint: "This changes how much of the ledger is cash and how much is invested, not its total. It isn't a deposit or an expense, and Reconcile shows it as a buy or a sale.",
  submitButton: "Move money",
  submitError: "Failed to move money. Please try again.",
  submittingButton: "Moving…",
  title: "Move Between Cash and Investments",
} as const;
