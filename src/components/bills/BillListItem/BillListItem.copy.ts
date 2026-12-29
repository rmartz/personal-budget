export const BILL_LIST_ITEM_COPY = {
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "Its payments still to come are removed. Its past payments stay, and its unspent money goes back to the Ledger.",
  deleteConfirmTitle: "Delete bill?",
  dueLabel: ({ amount, day }: { amount: string; day: string }) =>
    `${amount} due ${day}`,
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  estimatedDueLabel: ({ amount, day }: { amount: string; day: string }) =>
    `About ${amount} due ${day}`,
  monthlyHint: ({ amount }: { amount: string }) => `${amount} a month`,
  monthlySpread: ({
    amount,
    month,
    then,
  }: {
    amount: string;
    month: string;
    then: string;
  }) => `${amount} a month until ${month}, then ${then}`,
  overdrawsWarning:
    "The Ledger's cash would go below zero when this payment is made.",
  // Read before the name, so a screen reader says "Bill: Phone".
  screenReaderPrefix: "Bill: ",
  setAsideLabel: "set aside",
} as const;
