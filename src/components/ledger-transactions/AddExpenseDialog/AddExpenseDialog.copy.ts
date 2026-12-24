export const ADD_EXPENSE_DIALOG_COPY = {
  amountInvalidError: "Amount must be a positive number.",
  amountLabel: "Amount",
  budgetLabel: "From budget",
  cancelButton: "Cancel",
  dateLabel: "Date",
  descriptionLabel: "Description",
  descriptionPlaceholder: "e.g. Groceries",
  submitButton: "Add expense",
  submitError: "Failed to add expense. Please try again.",
  submittingButton: "Adding…",
  title: "New Expense",
  titleInLedger: ({ ledgerName }: { ledgerName: string }) =>
    `New Expense in ${ledgerName}`,
} as const;
