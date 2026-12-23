export const RECONCILE_ACCOUNT_TRANSFERS_VIEW_COPY = {
  buyFrom: ({ account }: { account: string }) => `Invest from ${account}`,
  deletedAccount: "Deleted account",
  emptyState: {
    buy: "No transfers needed.",
    none: "No transfers needed.",
    sell: "No transfers needed.",
  },
  hub: ({ account }: { account: string }) =>
    `Every transfer goes to or from your Primary account (${account}).`,
  hubChosenHint: "The Account you chose to move money through.",
  hubInferredHint:
    "Picked by Reconcile: the Everyday Account with the highest target, or the highest of all without one.",
  nothingToMove: {
    buy: "Nothing to move: no Account has cash to spare.",
    none: "Nothing to move: no Account has cash to spare.",
    sell: "Nothing to move: no Account has cash to spare.",
  },
  sellInto: ({ account }: { account: string }) => `Sell into ${account}`,
  transfer: ({ from, to }: { from: string; to: string }) => `${from} → ${to}`,
} as const;
