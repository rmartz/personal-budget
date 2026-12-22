export const UPDATE_BALANCE_DIALOG_COPY = {
  cancelButton: "Cancel",
  description: (month: string) =>
    `For ${month}. Reconcile shows the same figures, and a blank field clears one.`,
  monthClosedError: (month: string) =>
    `${month} has closed, so its balances can't be changed.`,
  saveButton: "Save",
  saveError: "The balance couldn't be saved. Try again.",
  savingButton: "Saving…",
  title: (name: string) => `Update ${name}`,
} as const;
