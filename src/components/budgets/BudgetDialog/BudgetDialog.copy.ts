export const BUDGET_DIALOG_COPY = {
  amountInvalid: "Enter an amount above zero.",
  amountLabel: "Cap",
  amountPlaceholder: "0.00",
  cancelButton: "Cancel",
  capBelowMonthly: "The cap can't be less than the amount each month.",
  createButton: "Create budget",
  editTitle: "Edit Budget",
  monthlyLabel: "Each month",
  nameLabel: "Name",
  namePlaceholder: "e.g. Eating Out",
  nameRequired: "Enter a name.",
  newDescription:
    "Each month a budget collects its amount from your deposits, ahead of your goals, for spending the next month. What it doesn't spend carries over, up to its cap.",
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
