export const BUDGET_LIST_ITEM_COPY = {
  capLabel: (cap: string) => `Cap ${cap}`,
  collectingLabel: (amount: string) => `${amount} for next month`,
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "Its spending stays in the ledger. What it has left goes to this ledger's other budgets and goals.",
  deleteConfirmTitle: "Delete budget?",
  editButton: "Edit",
  heldValueText: (percent: number, cap: string) =>
    `${percent.toString()}% of its ${cap} cap`,
  monthlyLabel: (amount: string) => `${amount} a month`,
  noMonthlyAmount: "No monthly amount",
  reorderFailedToast: "The new order couldn't be saved. Try again.",
  // Read before the name, so a screen reader says "Budget: Eating Out".
  screenReaderPrefix: "Budget: ",
  spentAheadHint: (amount: string) =>
    `${amount} was spent beyond what this budget had available, so next month starts with what it collects this month less ${amount}.`,
  spentAheadLabel: "Spent ahead",
} as const;
