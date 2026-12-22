export const BUDGET_DIALOG_COPY = {
  amountInvalid: "Enter an amount above zero.",
  amountLabel: "Carryover cap",
  cancelButton: "Cancel",
  capHint:
    "The most it carries over unspent from earlier months. This month's amount and next month's never count towards it. Leave it blank for no limit.",
  createButton: "Create budget",
  editTitle: "Edit Budget",
  /** The monthly amount, as a required-field error names it. */
  monthlyField: "Monthly amount",
  monthlyLabel: "Each month",
  nameLabel: "Name",
  namePlaceholder: "e.g. Eating Out",
  newDescription:
    "Each month a budget collects its amount from your deposits, ahead of your goals, for spending the next month, after first making up anything this month is short. What it doesn't spend carries over, up to its carryover cap if it has one.",
  newTitle: "New Budget",
  openingFunded: (amount: string) =>
    `It starts with ${amount} to spend this month, from the ledger's free cash.`,
  openingPartlyFunded: (available: string, asked: string) =>
    `Only ${available} of free cash is available, so this budget will start with ${available} of its ${asked}.`,
  openingUnfunded: (asked: string) =>
    `This ledger has no free cash, so this budget will start with nothing of its ${asked}.`,
  saveButton: "Save",
  savingButton: "Saving…",
  submitError: "The budget couldn't be saved. Try again.",
} as const;
