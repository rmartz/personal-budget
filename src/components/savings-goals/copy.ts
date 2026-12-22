export const EDIT_SAVINGS_GOAL_DIALOG_COPY = {
  cancelButton: "Cancel",
  dialogTitle: "Edit Goal",
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  editButton: "Edit",
  editGoalButton: "Edit goal",
  nameLabel: "Name",
  namePlaceholder: "e.g. Emergency Fund",
  nameRequired: "Name is required.",
  saveButton: "Save",
  submitError: "Failed to save. Please try again.",
  targetAmountInvalid: "Target amount must be a positive number.",
  targetAmountLabel: "Target Amount",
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
  columnActions: "Actions",
  // A list with budgets: a budget shows what it has left, not "funded" (#759).
  columnAvailableWithBudgets: "Available",
  columnFunded: "Funded",
  columnName: "Goal",
  columnNameWithBudgets: "Budget or Goal",
  columnPriority: "#",
  columnProgress: "Progress",
  columnTarget: "Target",
  columnTargetWithBudgets: "Amount",
  emptyStateMessage:
    "No savings goals yet. Create your first goal to get started.",
  moveDownAriaLabel: ({ name }: { name: string }) => `Move down ${name}`,
  moveDownButton: "Move down",
  moveUpAriaLabel: ({ name }: { name: string }) => `Move up ${name}`,
  moveUpButton: "Move up",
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
  reorderFailedToast:
    "Couldn't reorder the goals. One of them may have been closed, deleted or moved.",
  // Read before the name, so a screen reader says "Goal: Buy a car".
  screenReaderPrefix: "Goal: ",
} as const;
