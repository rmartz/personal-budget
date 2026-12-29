export const BILL_LIST_ITEM_COPY = {
  collectingLabel: ({ amount, month }: { amount: string; month: string }) =>
    `Collecting ${amount} for ${month}`,
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "Its payments still to come are removed. Its past payments stay, and its unspent money goes back to the Ledger.",
  deleteConfirmTitle: "Delete Bill?",
  dueLabel: ({ amount, day }: { amount: string; day: string }) =>
    `${amount} due ${day}`,
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  estimatedDueLabel: ({ amount, day }: { amount: string; day: string }) =>
    `About ${amount} due ${day}`,
  overdrawsWarning:
    "The Ledger's cash would go below zero when this payment is made.",
  // Read before the name, so a screen reader says "Bill: Phone".
  screenReaderPrefix: "Bill: ",
  setAsideLabel: "set aside",
} as const;
