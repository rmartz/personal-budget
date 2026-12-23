export const BUDGET_LIST_ITEM_COPY = {
  capLabel: (cap: string) => `Carryover cap ${cap}`,
  capValueText: (percent: number, cap: string) =>
    `${percent.toString()}% of its ${cap} carryover cap`,
  carriedOverLabel: ({ amount }: { amount: string }) =>
    `${amount} carried over`,
  collectingLabel: (amount: string) => `${amount} set aside for next month`,
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "Its spending stays. Its unspent money goes back to the Ledger.",
  deleteConfirmTitle: "Delete budget?",
  deleteUnusedDescription:
    "Nothing was spent from it, so its money goes back to the Ledger.",
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  monthlyLabel: (amount: string) => `${amount} a month`,
  monthlyValueText: (percent: number, monthly: string) =>
    `${percent.toString()}% of next month's ${monthly}`,
  // Read before the name, so a screen reader says "Budget: Eating Out".
  screenReaderPrefix: "Budget: ",
  spentAheadHint: (collected: string, spentAhead: string) =>
    `${collected} collected, less ${spentAhead} spent ahead this month`,
  spentAheadValueText: (base: string, amount: string) =>
    `${base}, less ${amount} spent ahead`,
  uncappedLabel: "No carryover cap",
} as const;
