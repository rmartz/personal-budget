export const BUDGET_LIST_ITEM_COPY = {
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "Its spending stays in the ledger. What it has left goes to this ledger's other budgets and goals.",
  deleteConfirmTitle: "Delete budget?",
  editButton: "Edit",
  leftLabel: (percent: number) => `${percent.toString()}% left`,
  leftValueText: (left: string, amount: string) => `${left} left of ${amount}`,
  reorderFailedToast: "The new order couldn't be saved. Try again.",
  // Read before the name, so a screen reader says "Budget: Eating Out".
  screenReaderPrefix: "Budget: ",
  spentAheadHint: (amount: string) =>
    `${amount} was spent beyond what this budget had. It is repaid through its usual share of deposits, and until then as much of the ledger's money is held back so it isn't shown as free.`,
  spentAheadLabel: "Spent ahead",
} as const;
