export const HOLDING_DIALOG_COPY = {
  addTitle: "Add holding",
  cancelButton: "Cancel",
  currentValueHint:
    "Fills in this holding's balance for this month on Reconcile.",
  currentValueLabel: "Current value",
  currentValueSaveError:
    "The holding was added, but its current value couldn't be saved. Try again, or enter it on Reconcile.",
  editTitle: "Edit holding",
  monthClosedError:
    "The holding was added, but this month has closed, so its current value can't be entered for it.",
  nameLabel: "Name",
  namePlaceholder: "e.g. US Stocks",
  nameRequiredError: "Name is required.",
  saveButton: "Save",
  savingButton: "Saving…",
  submitError: "Failed to save holding. Please try again.",
  targetPercentInvalidError: "Target must be between 0 and 100.",
  targetPercentLabel: "Target %",
  targetPercentPlaceholder: "e.g. 60",
  targetPercentRequiredError: "Target is required.",
} as const;
