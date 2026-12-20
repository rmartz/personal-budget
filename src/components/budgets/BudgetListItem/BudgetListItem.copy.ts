export const BUDGET_LIST_ITEM_COPY = {
  budgetLabel: "Budget",
  editButton: "Edit",
  leftLabel: (percent: number) => `${percent.toString()}% left`,
  leftValueText: (left: string, amount: string) => `${left} left of ${amount}`,
  spentAheadLabel: "Spent ahead",
  spentAheadHint: (amount: string) =>
    `${amount} was spent beyond what this budget had. Your next deposits cover it before refilling the budget.`,
  deleteConfirmTitle: "Delete budget?",
  deleteConfirmDescription:
    "Its spending stays in the ledger. What it has left goes to this ledger's other budgets and goals.",
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  reorderFailedToast: "The new order couldn't be saved. Try again.",
} as const;
