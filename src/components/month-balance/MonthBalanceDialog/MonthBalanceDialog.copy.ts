export const MONTH_BALANCE_DIALOG_COPY = {
  cancelButton: "Cancel",
  hint: (month: string) => `For ${month}, as also shown on Reconcile.`,
  loadFailedNote:
    "This month's figures couldn't be loaded, so the fields start blank.",
  monthClosedError: (month: string) =>
    `${month} has closed, so its balances can't change.`,
  saveButton: "Save",
  saveError: "The balance couldn't be saved. Please try again.",
  savingButton: "Saving…",
} as const;
