export const DELETE_CREDIT_CARD_DIALOG_COPY = {
  billsUnavailable:
    "Any Bills charged to it will be paid from your Primary account instead.",
  cancelButton: "Cancel",
  chargedBills: ({ count }: { count: number }) =>
    count === 1
      ? "This Bill is charged to it and will be paid from your Primary account instead:"
      : "These Bills are charged to it and will be paid from your Primary account instead:",
  confirmButton: "Delete",
  deleteError: "Failed to delete credit card. Please try again.",
  deletingButton: "Deleting…",
  message: (name: string) =>
    `Are you sure you want to delete "${name}"? This action cannot be undone.`,
  title: "Delete credit card",
} as const;
