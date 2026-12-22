export const MONTH_BALANCE_DIALOG_COPY = {
  cancelButton: "Cancel",
  hint: (month: string) =>
    `The balance for ${month}. Reconcile shows the same figure, and saving here replaces it there.`,
  monthClosedError: (month: string) =>
    `${month} has closed, so its balances can't change.`,
  saveButton: "Save",
  saveError: "The balance couldn't be saved. Please try again.",
  savingButton: "Saving…",
} as const;
