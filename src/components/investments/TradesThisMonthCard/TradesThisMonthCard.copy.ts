export const TRADES_THIS_MONTH_CARD_COPY = {
  bought: ({ holding }: { holding: string }) => `Bought ${holding}`,
  deleteError: "That trade couldn't be deleted. Try again.",
  deleteLabel: ({ trade }: { trade: string }) => `Delete ${trade}`,
  empty:
    "No trades recorded this month. Record what you buy or sell, and Reconcile counts it.",
  heading: "Trades this month",
  removedHolding: "A deleted holding",
  sold: ({ holding }: { holding: string }) => `Sold ${holding}`,
} as const;
