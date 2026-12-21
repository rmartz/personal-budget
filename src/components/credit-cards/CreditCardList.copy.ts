export const CREDIT_CARD_LIST_COPY = {
  addButton: "+ Add credit card",
  deleteAriaLabel: (name: string) => `Delete ${name}`,
  deleteButton: "Delete",
  editAriaLabel: (name: string) => `Edit ${name}`,
  editButton: "Edit",
  emptyState:
    "No credit cards yet. Add a card to enter its balances on Reconcile each month.",
  heading: "CREDIT CARDS",
  loadError: "Couldn't load your credit cards. Refresh the page to try again.",
  loading: "Loading credit cards…",
} as const;
