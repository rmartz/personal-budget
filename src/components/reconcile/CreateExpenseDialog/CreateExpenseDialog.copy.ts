export const CREATE_EXPENSE_DIALOG_COPY = {
  addAsCardButton: "Add as a card",
  amountInvalidError: "Monthly amount must be a positive number.",
  amountLabel: "Monthly amount",
  amountLabelVaries: "Typical monthly amount",
  amountPlaceholder: "e.g. 450.00",
  cancelButton: "Cancel",
  /** Shown when the name reads like a card's bill. */
  cardBillNote:
    "A card's bill isn't an expense: add the card, and its balances on Reconcile count the bill.",
  creatingButton: "Creating…",
  /** Shown when the name is one of the user's cards. */
  existingCardNote:
    "That looks like the bill for one of your cards. Its balances on Reconcile already count the bill, so it isn't an expense.",
  keepAsExpenseButton: "It's not a card's bill",
  nameLabel: "Name",
  namePlaceholder: "e.g. Rent",
  nameRequiredError: "Name is required.",
  submitButton: "Create",
  submitError: "Failed to create expense. Please try again.",
  title: "New Expense",
} as const;
