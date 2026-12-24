export const BUDGET_DIALOG_COPY = {
  amountInvalid: "Enter an amount above zero.",
  amountLabel: "Carryover cap",
  cancelButton: "Cancel",
  capHint:
    "The most unspent money it keeps from past months (blank for no cap).",
  createButton: "Create budget",
  editTitle: "Edit Budget",
  /** The monthly amount, as a required-field error names it. */
  monthlyField: "Monthly amount",
  monthlyLabel: "Each month",
  nameLabel: "Name",
  namePlaceholder: "e.g. Eating Out",
  newDescription:
    "Each month this much of the Ledger's deposits is kept for next month's spending.",
  newTitle: "New Budget",
  openingFunded: (amount: string) =>
    `Starts with ${amount} of free money to spend this month.`,
  openingPartlyFunded: (available: string, asked: string) =>
    `Only ${available} is free, so it starts with that of its ${asked}.`,
  openingUnfunded: (asked: string) =>
    `Nothing is free, so it starts with none of its ${asked}.`,
  saveButton: "Save",
  savingButton: "Saving…",
  submitError: "The budget couldn't be saved. Try again.",
} as const;
