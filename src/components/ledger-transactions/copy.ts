export const LEDGER_TRANSACTION_LIST_COPY = {
  addDepositButton: "Add deposit",
  addExpenseButton: "Add expense",
  billLinkLabel: ({ name }: { name: string }) => `Bill: ${name}`,
  billPaymentLabel: "Bill payment",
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
    `This is a purchase for the Closed Goal ${goalName} and is removed from it too. This can't be undone.`,
  deleteClosingPurchaseDescription: (goalName: string) =>
    `This purchase closed the Goal ${goalName}. Reopen the Goal or delete it with the Expense.`,
  deleteConfirmButton: "Delete",
  deleteConfirmDescription: "This can't be undone.",
  deleteConfirmTitle: "Delete transaction?",
  deletedBillLabel: "Bill payment · Bill deleted",
  deletedBudgetLabel: "Budget spending · budget deleted",
  deleteDeletedGoalPurchaseDescription:
    "This was a purchase for a deleted Goal. This can't be undone.",
  deletedGoalLabel: "Goal purchase · goal deleted",
  deleteEarmarkDescription: (goalName: string) =>
    `This deposit funds the Goal ${goalName}. This can't be undone.`,
  deleteGoalButton: "Delete goal",
  deleteGoalPurchaseDescription: (goalName: string) =>
    `This is a purchase for the Goal ${goalName} and is removed from it too. This can't be undone.`,
  deleteKeepGoalClosedButton: "Keep goal closed",
  deleteReopenGoalButton: "Reopen goal",
  earmarkGoneLabel: "For a goal no longer in this ledger",
  earmarkLabel: "For a goal",
  earmarkLinkLabel: (goalName: string) => `For goal: ${goalName}`,
  editAriaLabel: ({ description }: { description: string }) =>
    `Edit transaction: ${description}`,
  editButtonLabel: "Edit transaction",
  emptyStateMessage: "No transactions yet.",
  goalLinkLabel: (goalName: string) => `Goal: ${goalName}`,
  goalPurchaseLabel: "Goal purchase",
  goalTransferLabel: "Goal funding moved between ledgers",
  moveHint: "Moved between cash and Investments. The total didn't change.",
  narrowDetailSeparator: "·",
  oneOffLabel: "One-off: left out of projections",
  scheduledBadge: "Scheduled",
  showEarlierMonthsButton: "Show earlier months",
  skipAriaLabel: ({ description }: { description: string }) =>
    `Skip payment: ${description}`,
  skipBillPaymentButton: "Skip payment",
  skipBillPaymentDescription: ({ name }: { name: string }) =>
    `This skips one payment of ${name}. Its later payments still happen.`,
  skipBillPaymentTitle: "Skip this payment?",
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
