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
      "That's less than the goal's funding. The excess funding will be redistributed to the ledger's other open goals.",
    "spent-meets-target": (spent: string) =>
      `You've already spent ${spent} on this goal, which meets this target.`,
    "spent-past-target": (spent: string) =>
      `You've already spent ${spent} on this goal, which is more than this target.`,
  },
  unreadableLedgerError:
    "Nothing was saved. This goal can't move while some records in its current ledger can't be read.",
} as const;

export const GOAL_LEDGER_FIELD_COPY = {
  label: "Ledger",
  lockedHint: {
    purchases:
      "This goal has purchases, so it stays in this ledger with their expenses.",
    "unreadable-ledger":
      "This goal can't move while some records in this ledger can't be read.",
  },
  moveWarning:
    "The goal's funding moves with it, out of this ledger. It goes last in the new ledger's priorities.",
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
  columnNameWithBudgets: "Budget or Goal",
  columnPriority: "#",
  columnProgress: "Progress",
  columnReorder: "Reorder",
  columnTarget: "Target",
  columnTargetWithBudgets: "Amount",
  dragHandleLabel: ({ name }: { name: string }) => `Reorder ${name}`,
  dragInstructions:
    "To reorder, press Space or Enter to pick it up, the up and down arrow keys to move it, and Space or Enter again to drop it. Press Escape to cancel.",
  emptyStateMessage:
    "No savings goals yet. Create your first goal to get started.",
  // A place in a group, as the announcements read it: "2 of 5".
  place: ({ count, position }: { count: number; position: number }) =>
    `${String(position)} of ${String(count)}`,
  reorderFailedToast:
    "Couldn't save the new order. The list may have changed in another tab, or an item was closed or deleted.",
} as const;

export const SAVINGS_GOAL_LIST_ITEM_COPY = {
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "This removes the savings goal. Its unspent funding goes to the ledger's other open goals from today, and its purchases stay in the ledger. This can't be undone.",
  deleteConfirmOwed: (amount: string) =>
    `This removes the savings goal, and its purchases stay in the ledger. It spent ${amount} ahead of its funding: later deposits make that up before they fund the other goals. This can't be undone.`,
  deleteConfirmTitle: "Delete savings goal?",
  deleteMenuLabel: "Delete",
  deleteNewDescription:
    "This removes the savings goal as if it never existed: the money already saved for it goes back to the ledger's free money. This can't be undone.",
  fundedLabel: "Funded",
  overflowMenuLabel: "More options",
  overspentLabel: "Overspent",
  owedLabel: "Spent ahead",
  // Read before the name, so a screen reader says "Goal: Buy a car".
  screenReaderPrefix: "Goal: ",
} as const;
