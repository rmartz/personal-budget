export const BUDGET_LIST_ITEM_COPY = {
  capLabel: (cap: string) => `Carryover cap ${cap}`,
  capValueText: (percent: number, cap: string) =>
    `${percent.toString()}% of its ${cap} carryover cap`,
  carriedOverLabel: ({ amount }: { amount: string }) =>
    `${amount} carried over`,
  collectingLabel: (amount: string) => `${amount} for next month`,
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "Any spending from it stays in the ledger. What it hasn't spent of the money it started with goes back to free cash, and the rest goes to this ledger's other budgets and goals.",
  deleteConfirmTitle: "Delete budget?",
  deleteUnusedDescription:
    "It's new and nothing has been spent from it, so it's removed as if it never existed. The money it started with stays free cash, and what it collected goes to this ledger's other budgets and goals.",
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  monthlyLabel: (amount: string) => `${amount} a month`,
  monthlyValueText: (percent: number, monthly: string) =>
    `${percent.toString()}% of next month's ${monthly}`,
  reorderFailedToast: "The new order couldn't be saved. Try again.",
  // Read before the name, so a screen reader says "Budget: Eating Out".
  screenReaderPrefix: "Budget: ",
  spentAheadHint: (collected: string, spentAhead: string) =>
    `${collected} collected, less ${spentAhead} spent ahead this month`,
  spentAheadValueText: (base: string, amount: string) =>
    `${base}, less ${amount} spent ahead`,
  uncappedLabel: "No carryover cap",
} as const;
