export const CREDIT_CARD_LIST_COPY = {
  deleteAriaLabel: (name: string) => `Delete ${name}`,
  deleteButton: "Delete",
  editAriaLabel: (name: string) => `Edit ${name}`,
  editButton: "Edit",
  emptyState:
    "No credit cards yet. Add one to enter its balances on Reconcile each month.",
  heading: "CREDIT CARDS",
  loadError: "Couldn't load your credit cards. Refresh the page to try again.",
  loading: "Loading credit cards…",
  statementBalanceLabel: "Statement balance",
  totalBalanceLabel: "Total balance",
  updateBalanceAriaLabel: (name: string) => `Update balances of ${name}`,
  updateBalanceButton: "Update balance",
  updateBalanceTitle: (name: string) => `${name} balances`,
} as const;
