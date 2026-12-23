export const EDIT_TRADE_DIALOG_COPY = {
  amountLabel: "Amount",
  amountRequiredError: "Enter an amount more than zero.",
  cancelButton: "Cancel",
  dateLabel: "Date",
  dateRequiredError: "Enter the date of the trade.",
  description: ({ holding }: { holding: string }) =>
    `Correct this trade of ${holding}. A month that has closed keeps the figures it closed with.`,
  kindBuy: "Buy",
  kindLabel: "Buy or sell",
  kindSell: "Sell",
  saveButton: "Save trade",
  savingButton: "Saving…",
  submitError: "The trade couldn't be saved. Try again.",
  title: "Edit trade",
} as const;
