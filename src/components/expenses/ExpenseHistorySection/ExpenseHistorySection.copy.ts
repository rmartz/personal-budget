export const EXPENSE_HISTORY_SECTION_COPY = {
  average: "Average",
  averageWithoutEstimates: "Average without estimates",
  chargedToCard: "Charged to a card, so Reconcile doesn't record it.",
  empty: "Nothing recorded on Reconcile in the past 12 months.",
  estimatedHint: "The month counted the expected amount.",
  estimatedMarker: "est.",
  loadError: "Couldn't load the history. Refresh the page to try again.",
  loading: "Loading history…",
  noAmount: "—",
  noAmountLabel: "No amount recorded",
  recordedAs: (name: string) => `Recorded as “${name}”`,
  title: "History",
} as const;
