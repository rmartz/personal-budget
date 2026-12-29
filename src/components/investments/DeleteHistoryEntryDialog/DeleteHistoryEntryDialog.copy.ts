interface EntryMessageParams {
  amount: string;
  date: string;
  /** Undefined for a trade of a Holding since deleted. */
  holding: string | undefined;
}

export const DELETE_HISTORY_ENTRY_DIALOG_COPY = {
  cancelButton: "Cancel",
  confirmButton: "Delete",
  deleteTradeError: "Failed to delete trade. Please try again.",
  deleteValueError: "Failed to delete value. Please try again.",
  deletingButton: "Deleting…",
  purchaseMessage: ({ amount, date, holding }: EntryMessageParams) =>
    `Are you sure you want to delete the ${amount} purchase of ${holding ?? "a deleted Holding"} on ${date}? This action cannot be undone.`,
  saleMessage: ({ amount, date, holding }: EntryMessageParams) =>
    `Are you sure you want to delete the ${amount} sale of ${holding ?? "a deleted Holding"} on ${date}? This action cannot be undone.`,
  tradeTitle: "Delete trade",
  valueMessage: ({ amount, date, holding }: EntryMessageParams) =>
    `Are you sure you want to delete the ${amount} value of ${holding ?? "a deleted Holding"} entered for ${date}? This action cannot be undone.`,
  valueTitle: "Delete value",
} as const;
