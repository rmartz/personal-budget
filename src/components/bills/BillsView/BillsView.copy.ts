export const BILLS_VIEW_COPY = {
  addButton: "Add bill",
  deleteAriaLabel: ({ name }: { name: string }) => `Delete ${name}`,
  deleteButton: "Delete",
  deleteError: "The Bill couldn't be deleted. Try again.",
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  editButton: "Edit",
  emptyState: "No Bills yet.",
  estimatedMarker: "est.",
  loadError: "Couldn't load your Bills. Refresh the page to try again.",
  loading: "Loading Bills…",
  tagline: "What your Ledgers pay on a schedule, such as rent or insurance.",
  title: "Bills",
} as const;
