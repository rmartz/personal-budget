export const BILLS_VIEW_COPY = {
  addButton: "Add bill",
  deleteAriaLabel: ({ name }: { name: string }) => `Delete ${name}`,
  deleteError: "The Bill couldn't be deleted. Try again.",
  due: ({ day }: { day: string }) => `Due ${day}`,
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  emptyState: "No Bills yet.",
  estimatedMarker: "est.",
  /** Its Ledger, and how often it repeats when the dialog has a name for that. */
  ledgerAndRepeat: ({
    name,
    repeat,
  }: {
    name: string;
    repeat: string | undefined;
  }) =>
    repeat === undefined ? `${name} Ledger` : `${name} Ledger · ${repeat}`,
  loadError: "Couldn't load your Bills. Refresh the page to try again.",
  loading: "Loading Bills…",
  tagline: "What your Ledgers pay on a schedule, such as rent or insurance.",
  title: "Bills",
} as const;
