export const EDIT_TRANSACTION_DIALOG_COPY = {
  amountInvalidError: "Amount must be a positive number.",
  amountLabel: "Amount",
  billFollowsNote:
    "The Bill takes this amount. Its later payments follow unless you changed them.",
  budgetLabel: "From budget",
  cancelButton: "Cancel",
  dateInvalidError: "Date is invalid.",
  dateLabel: "Date",
  descriptionLabel: "Description",
  descriptionPlaceholder: "e.g. Groceries",
  earmarkDateFrozenError: (moveDay: string) =>
    `A Goal moved out of this Ledger on ${moveDay}, so this deposit can't be re-dated across that day.`,
  goalLabel: "For",
  goalNotInLedgerOption: "A goal no longer in this ledger",
  notesLabel: "Notes",
  notesPlaceholder: "e.g. Booking reference",
  submitButton: "Save",
  submitError: "Failed to save. Please try again.",
  submittingButton: "Saving…",
  title: "Edit Transaction",
} as const;
