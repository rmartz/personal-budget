export const BUDGET_LIST_ITEM_COPY = {
  capLabel: (cap: string) => `Cap ${cap}`,
  capValueText: (percent: number, cap: string) =>
    `${percent.toString()}% of its ${cap} cap`,
  collectingLabel: (amount: string) => `${amount} for next month`,
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "Its spending stays in the ledger. What it has left goes to this ledger's other budgets and goals.",
  deleteConfirmTitle: "Delete budget?",
  editButton: "Edit",
  monthlyLabel: (amount: string) => `${amount} a month`,
  monthlyValueText: (percent: number, monthly: string) =>
    `${percent.toString()}% of next month's ${monthly}`,
  reorderFailedToast: "The new order couldn't be saved. Try again.",
  // Read before the name, so a screen reader says "Budget: Eating Out".
  screenReaderPrefix: "Budget: ",
  spentAheadHint: (collected: string, spentAhead: string) =>
    `${collected} collected, less ${spentAhead} spent ahead this month, beyond what was available.`,
  spentAheadValueText: (base: string, amount: string) =>
    `${base}, less ${amount} spent ahead`,
} as const;
