export const BUDGET_DIALOG_COPY = {
  amountInvalid: "Enter an amount above zero.",
  amountLabel: "Carryover cap",
  cancelButton: "Cancel",
  capHint:
    "The most unspent money it keeps from past months (blank for Uncapped).",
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
    `Starts with ${amount} of free cash to spend this month.`,
  openingPartlyFunded: (available: string, asked: string) =>
    `Only ${available} of the ${asked} is free, so it starts with that.`,
  openingUnfunded: (asked: string) =>
    `No cash is free, so it starts with none of its ${asked}.`,
  saveButton: "Save",
  savingButton: "Saving…",
  submitError: "The budget couldn't be saved. Try again.",
} as const;
