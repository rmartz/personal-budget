export const EDIT_SAVINGS_GOAL_DIALOG_COPY = {
  cancelButton: "Cancel",
  dialogTitle: "Edit Goal",
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  editGoalButton: "Edit goal",
  nameLabel: "Name",
  namePlaceholder: "e.g. Emergency Fund",
  saveButton: "Save",
  submitError: "Failed to save. Please try again.",
  targetAmountInvalid: "Target amount must be a positive number.",
  targetAmountLabel: "Target amount",
  targetOutcome: {
    "excess-funding":
      "Less than the Goal's funding. The excess goes to the other Goals.",
    "spent-meets-target": (spent: string) =>
      `Already spent ${spent}, which meets this target.`,
    "spent-past-target": (spent: string) =>
      `Already spent ${spent}, which is more than this target.`,
  },
  unreadableLedgerError:
    "Nothing was saved. Some records in this Goal's Ledger can't be read.",
} as const;

export const GOAL_LEDGER_FIELD_COPY = {
  label: "Ledger",
  lockedHint: {
    purchases: "Locked: this Goal has purchases.",
    "unreadable-ledger": "Locked: some records in this Ledger can't be read.",
  },
  moveWarning: "Its funding moves with it. It goes last in the new Ledger.",
} as const;

export const SAVINGS_GOAL_LIST_COPY = {
  // Read by screen readers as a row is dragged (#1171).
  announceCancelled: ({ name, place }: { name: string; place: string }) =>
    `Reordering cancelled. ${name} stays at ${place}.`,
  announceDropped: ({ name, place }: { name: string; place: string }) =>
    `${name} dropped at ${place}.`,
  announceMoved: ({ name, place }: { name: string; place: string }) =>
    `${name} moved to ${place}.`,
  announcePickedUp: ({ name, place }: { name: string; place: string }) =>
    `Picked up ${name}, at ${place}.`,
  columnActions: "Actions",
  // A list with budgets: a budget shows what it has left, not "funded" (#759).
  columnAvailableWithBudgets: "Available",
  columnFunded: "Funded",
  columnName: "Goal",
  columnNameBill: "Bill",
  columnNameWithBudgets: "Budget or Goal",
  columnNextPayment: "Next payment",
  columnPriority: "Priority",
  columnProgress: "Progress",
  columnReorder: "Reorder",
  columnRepeats: "Repeats",
  columnSetAside: "Set aside",
  columnTarget: "Target",
  columnTargetWithBudgets: "Amount",
  dragHandleLabel: ({ name }: { name: string }) => `Reorder ${name}`,
  dragInstructions:
    "To reorder, press Space or Enter to pick it up, the up and down arrow keys to move it, and Space or Enter again to drop it. Press Escape to cancel.",
  emptyBillsMessage: "No Bills or Subscriptions yet.",
  emptyStateMessage: "No Budgets or Goals yet.",
  // A place in a group, as the announcements read it: "2 of 5".
  place: ({ count, position }: { count: number; position: number }) =>
    `${String(position)} of ${String(count)}`,
  reorderFailedToast:
    "Couldn't save the new order. Reload the page to try again.",
} as const;

export const SAVINGS_GOAL_LIST_ITEM_COPY = {
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "Its unspent funding goes to the other Goals. Its purchases stay. This can't be undone.",
  deleteConfirmOwed: (amount: string) =>
    `It spent ${amount} ahead of funding, which later deposits make up first. This can't be undone.`,
  deleteConfirmTitle: "Delete Goal?",
  deleteMenuLabel: "Delete",
  deleteNewDescription:
    "Its money goes back to the Ledger's free money. This can't be undone.",
  fundedLabel: "Funded",
  // Under the name in a narrow card, where Target has no column (#1262).
  narrowTargetLabel: ({ amount }: { amount: string }) => `Target ${amount}`,
  overflowMenuLabel: "More options",
  overspentLabel: "Overspent",
  owedLabel: "Spent ahead",
  // Read before the name, so a screen reader says "Goal: Buy a car".
  screenReaderPrefix: "Goal: ",
} as const;
