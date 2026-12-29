export const TRADES_THIS_MONTH_CARD_COPY = {
  bought: ({ holding }: { holding: string }) => `Bought ${holding}`,
  deleteLabel: ({ trade }: { trade: string }) => `Delete ${trade}`,
  empty: "No trades recorded this month.",
  heading: "Trades this month",
  removedHolding: "A deleted Holding",
  sold: ({ holding }: { holding: string }) => `Sold ${holding}`,
} as const;
