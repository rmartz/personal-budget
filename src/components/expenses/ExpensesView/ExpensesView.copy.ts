export const EXPENSES_VIEW_COPY = {
  addExpenseButton: "Add expense",
  breadcrumb: "Expenses",
  deleteAriaLabel: (name: string) => `Delete ${name}`,
  deleteButton: "Delete",
  editAriaLabel: (name: string) => `Edit ${name}`,
  editButton: "Edit",
  emptyState:
    "No recurring expenses yet. Add your first expense to get started.",
  loadError: "Couldn't load your expenses. Refresh the page to try again.",
  loading: "Loading expenses…",
  tagline:
    "Predictable costs such as rent or a membership. Credit cards go on the Accounts page instead: if an expense stands in for a card's bill, add the card there and delete the expense.",
  title: "Recurring expenses",
} as const;
