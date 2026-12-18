export const EXPENSE_HISTORY_DIALOG_COPY = {
  average: "Average",
  averageWithoutEstimates: "Average without estimates",
  chargedToCard:
    "This expense is charged to a card, so Reconcile doesn't record its amount.",
  closeButton: "Close",
  empty: "Nothing recorded on Reconcile in the past 12 months.",
  estimatedHint:
    "No amount was entered, so the month counted the expected amount.",
  estimatedMarker: "est.",
  loadError: "Couldn't load the history. Close it and try again.",
  loading: "Loading history…",
  noAmount: "—",
  noAmountLabel: "No amount recorded",
  recordedAs: (name: string) => `as ${name}`,
  title: (name: string) => `${name} History`,
} as const;
