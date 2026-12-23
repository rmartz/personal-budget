export const RECORD_TRADES_DIALOG_COPY = {
  amountLabel: ({ holding }: { holding: string }) => `Amount for ${holding}`,
  cancelButton: "Cancel",
  dateLabel: "Date",
  dateRequiredError: "Enter the date of the trades.",
  hint: "Enter what you bought or sold of each holding. Leave a holding blank if you didn't trade it.",
  kindBuy: "Buy",
  kindLabel: ({ holding }: { holding: string }) => `Buy or sell ${holding}`,
  kindSell: "Sell",
  noAmountError: "Enter an amount for at least one holding.",
  prefilledHint:
    "Started from this month's recommendation. Change each amount to what you actually traded.",
  saveButton: "Save trades",
  savingButton: "Saving…",
  submitError: "Your trades couldn't be saved. Try again.",
  title: "Record trades",
} as const;
