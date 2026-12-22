export const MONTH_BALANCE_DIALOG_COPY = {
  cancelButton: "Cancel",
  cannotClearError:
    "Enter an amount. A recorded balance can only be cleared on Reconcile.",
  hint: (month: string) =>
    `For ${month}. Reconcile shows the same figures, and saving here replaces them there.`,
  loadFailedNote:
    "This month's figures couldn't be loaded, so the fields start blank. Only what you enter is saved.",
  monthClosedError: (month: string) =>
    `${month} has closed, so its balances can't change.`,
  requiredError: "Enter an amount.",
  requiredOneError: "Enter at least one balance.",
  saveButton: "Save",
  saveError: "The balance couldn't be saved. Please try again.",
  savingButton: "Saving…",
} as const;
