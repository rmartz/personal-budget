export const BILLS_VIEW_COPY = {
  addButton: "Add bill",
  deleteAriaLabel: ({ name }: { name: string }) => `Delete ${name}`,
  deleteError: "The Bill couldn't be deleted. Try again.",
  due: ({ day }: { day: string }) => `Due ${day}`,
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  emptyState: "No Bills yet.",
  estimatedMarker: "est.",
  ledger: ({ name }: { name: string }) => `${name} Ledger`,
  loadError: "Couldn't load your Bills. Refresh the page to try again.",
  loading: "Loading Bills…",
  /** How often it repeats, when the dialog has a name for that, and what pays it, once known. */
  schedule: ({
    paidFrom,
    repeat,
  }: {
    paidFrom: string | undefined;
    repeat: string | undefined;
  }) => [repeat, paidFrom].filter((part) => part !== undefined).join(" · "),
  tagline: "What your Ledgers pay on a schedule, such as rent or insurance.",
  title: "Bills",
} as const;
