export const LEDGER_TRANSACTION_LIST_COPY = {
  addDepositButton: "Add Deposit",
  addExpenseButton: "Add Expense",
  columnActions: "Actions",
  columnAmount: "Amount",
  columnBalance: "Balance",
  columnDate: "Date",
  columnDescription: "Description",
  columnType: "Type",
  deleteButtonLabel: "Delete transaction",
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "This transaction will be permanently deleted. This action cannot be undone.",
  deleteConfirmTitle: "Delete transaction?",
  deleteGoalPurchaseDescription: (goalName: string) =>
    `This expense is a purchase for the goal ${goalName}. Deleting it also removes the purchase from that goal. This action cannot be undone.`,
  editButtonLabel: "Edit transaction",
  emptyStateMessage:
    "No transactions yet. Record your first transaction to get started.",
  goalLinkLabel: (goalName: string) => `Goal: ${goalName}`,
  title: "Transaction History",
  typeDeposit: "Deposit",
  typeExpense: "Expense",
} as const;
