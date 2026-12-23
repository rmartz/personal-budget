export const HOLDING_DETAIL_VIEW_COPY = {
  backLink: "Back to Investments",
  breadcrumbParent: "Investments",
  currentValueHeading: "Current value",
  deleteTradeLabel: ({ date }: { date: string }) =>
    `Delete the trade of ${date}`,
  deleteValueLabel: ({ date }: { date: string }) =>
    `Delete the value entered for ${date}`,
  editTradeLabel: ({ date }: { date: string }) => `Edit the trade of ${date}`,
  enteredValue: "Value entered",
  estimatedHint: ({ since }: { since: string }) =>
    `Estimated from the ${since} value plus trades since.`,
  estimatedMarker: "est.",
  historyDateColumn: "Date",
  historyEmpty: "No values or trades yet.",
  historyEntryColumn: "Entry",
  historyHeading: "Value over time",
  historyValueColumn: "Value",
  loadError: "This holding couldn't be loaded. Try again.",
  loading: "Loading…",
  notFoundDescription: "It may have been deleted.",
  notFoundTitle: "Holding not found",
  noValue: "No value entered yet",
  recordValueButton: "Record value",
  tradeBought: ({ amount }: { amount: string }) => `Bought ${amount}`,
  tradeSold: ({ amount }: { amount: string }) => `Sold ${amount}`,
  unknownValue: "—",
} as const;
