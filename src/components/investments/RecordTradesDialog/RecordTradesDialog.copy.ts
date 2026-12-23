export const RECORD_TRADES_DIALOG_COPY = {
  addHoldingLabel: "Add a holding you traded",
  addHoldingPlaceholder: "Add holding…",
  amountLabel: ({ holding }: { holding: string }) => `Amount for ${holding}`,
  cancelButton: "Cancel",
  dateLabel: "Date",
  dateRequiredError: "Enter the date of the trades.",
  hint: "Add each holding you bought or sold, with the amount.",
  kindBuy: "Buy",
  kindLabel: ({ holding }: { holding: string }) => `Buy or sell ${holding}`,
  kindSell: "Sell",
  noAmountError: "Enter an amount for at least one holding.",
  prefilledHint:
    "Started from this month's recommendation. Change each amount to what you actually traded, and add any other holding you traded.",
  recommendedBuy: ({ amount }: { amount: string }) =>
    `Recommended: buy ${amount}`,
  recommendedSell: ({ amount }: { amount: string }) =>
    `Recommended: sell ${amount}`,
  removeLabel: ({ holding }: { holding: string }) => `Remove ${holding}`,
  saveButton: "Save trades",
  savingButton: "Saving…",
  submitError: "Your trades couldn't be saved. Try again.",
  title: "Record trades",
  totalBought: ({ amount }: { amount: string }) => `Total bought ${amount}`,
  totalNone: "Nothing traded yet",
  totalSold: ({ amount }: { amount: string }) => `Total sold ${amount}`,
} as const;
