export const EXPENSES_VIEW_COPY = {
  addExpenseButton: "Add bill",
  breadcrumb: "Bills",
  deleteAriaLabel: (name: string) => `Delete ${name}`,
  deleteButton: "Delete",
  editAriaLabel: (name: string) => `Edit ${name}`,
  editButton: "Edit",
  emptyState: "No Bills yet.",
  loadError: "Couldn't load your Bills. Refresh the page to try again.",
  loading: "Loading Bills…",
  tagline: "Monthly costs such as rent or a membership.",
  title: "Bills",
} as const;
