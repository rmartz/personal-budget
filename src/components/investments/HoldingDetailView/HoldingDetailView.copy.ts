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
    `The value you entered on ${since}, plus the trades recorded since. Record a value to replace it.`,
  estimatedMarker: "est.",
  historyDateColumn: "Date",
  historyEmpty:
    "No values or trades yet. Record a value to start the holding's history.",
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
