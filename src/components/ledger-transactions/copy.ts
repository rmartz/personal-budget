export const LEDGER_TRANSACTION_LIST_COPY = {
  addDepositButton: "Add deposit",
  addExpenseButton: "Add expense",
  budgetLinkLabel: (budgetName: string) => `Budget: ${budgetName}`,
  cashCapChanged: (cashCap: string) => `Cash cap changed to ${cashCap}`,
  cashCapChangeSeparator: "·",
  cashCapOpening: ({ cashCap }: { cashCap: string }) =>
    `Start of history: cash cap ${cashCap}`,
  cashCapRemoved: "Cash cap removed",
  cashCapSet: (cashCap: string) => `Cash cap set to ${cashCap}`,
  columnActions: "Actions",
  columnAmount: "Amount",
  columnBalance: "Balance",
  columnDate: "Date",
  columnDescription: "Description",
  columnType: "Type",
  deleteAriaLabel: ({ description }: { description: string }) =>
    `Delete transaction: ${description}`,
  deleteButtonLabel: "Delete transaction",
  deleteCancelButton: "Cancel",
  deleteClosedGoalPurchaseDescription: (goalName: string) =>
    `This expense is a purchase for the closed goal ${goalName}. Deleting it also removes the purchase from that goal. Keep the goal closed, or reopen it to save toward it again. This action cannot be undone.`,
  deleteClosingPurchaseDescription: (goalName: string) =>
    `This expense is the purchase that closed the goal ${goalName}. Reopen the goal to save toward it again, or delete the goal along with the expense. This action cannot be undone.`,
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "This transaction will be permanently deleted. This action cannot be undone.",
  deleteConfirmTitle: "Delete transaction?",
  deletedBudgetLabel: "Budget spending · budget deleted",
  deleteDeletedGoalPurchaseDescription:
    "This expense was a purchase for a goal that has since been deleted. This action cannot be undone.",
  deletedGoalLabel: "Goal purchase · goal deleted",
  deleteEarmarkDescription: (goalName: string) =>
    `This deposit is for the goal ${goalName}. Deleting it takes this funding away from that goal. This action cannot be undone.`,
  deleteGoalButton: "Delete goal",
  deleteGoalPurchaseDescription: (goalName: string) =>
    `This expense is a purchase for the goal ${goalName}. Deleting it also removes the purchase from that goal. This action cannot be undone.`,
  deleteKeepGoalClosedButton: "Keep goal closed",
  deleteReopenGoalButton: "Reopen goal",
  earmarkGoneLabel: "For a goal no longer in this ledger",
  earmarkLabel: "For a goal",
  earmarkLinkLabel: (goalName: string) => `For goal: ${goalName}`,
  editAriaLabel: ({ description }: { description: string }) =>
    `Edit transaction: ${description}`,
  editButtonLabel: "Edit transaction",
  emptyStateMessage:
    "No transactions yet. Record your first transaction to get started.",
  goalLinkLabel: (goalName: string) => `Goal: ${goalName}`,
  goalPurchaseLabel: "Goal purchase",
  goalTransferLabel: "Goal funding moved between ledgers",
  moveHint:
    "Moved between this ledger's cash and its investments: the split changed, the total didn't.",
  oneOffLabel: "One-off: left out of projections",
  scheduledBadge: "Scheduled",
  showEarlierMonthsButton: "Show earlier months",
  startingBalanceCashCap: ({ cashCap }: { cashCap: string }) =>
    `Cash cap ${cashCap}`,
  startingBalanceParts: (cash: string, invested: string) =>
    `Cash ${cash} · Invested ${invested}`,
  title: "Transaction History",
  typeDeposit: "Deposit",
  typeExpense: "Expense",
  typeMoveToCash: "To cash",
  typeMoveToInvestments: "To investments",
  typeStartingBalance: "Start of history",
} as const;
