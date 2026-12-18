export const EXPENSE_HISTORY_DIALOG_COPY = {
  average: "Average",
  averageWithoutEstimates: "Average without estimates",
  closeButton: "Close",
  empty: "Nothing recorded on Reconcile in the past 12 months.",
  estimatedHint:
    "No amount was entered, so the month counted the expected amount.",
  estimatedMarker: "est.",
  loadError: "Couldn't load the history. Close it and try again.",
  loading: "Loading history…",
  noAmount: "—",
  noAmountLabel: "No amount recorded",
  notRecorded:
    "Reconcile doesn't ask for this expense's amount, so it has no history.",
  recordedAs: (name: string) => `as ${name}`,
  title: (name: string) => `${name} History`,
} as const;
