export const HOLDING_VALUE_DIALOG_COPY = {
  cancelButton: "Cancel",
  dateLabel: "Date",
  dateRequiredError: "Enter the date of the value.",
  description: ({ holding }: { holding: string }) =>
    `What ${holding} was worth on the day. A value you already entered for that day is replaced; the other days' values are kept.`,
  futureDateError: "Enter today or an earlier day.",
  saveButton: "Save value",
  savingButton: "Saving…",
  submitError: "The value couldn't be saved. Try again.",
  title: "Record value",
  valueLabel: "Value",
} as const;
