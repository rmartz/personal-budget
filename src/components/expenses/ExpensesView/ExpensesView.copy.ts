export const EXPENSES_VIEW_COPY = {
  addExpenseButton: "Add expense",
  breadcrumb: "Expenses",
  deleteAriaLabel: (name: string) => `Delete ${name}`,
  deleteButton: "Delete",
  editAriaLabel: (name: string) => `Edit ${name}`,
  editButton: "Edit",
  emptyState: "No Expenses yet.",
  loadError: "Couldn't load your expenses. Refresh the page to try again.",
  loading: "Loading expenses…",
  tagline: "Predictable costs such as rent or a membership.",
  title: "Recurring expenses",
} as const;
