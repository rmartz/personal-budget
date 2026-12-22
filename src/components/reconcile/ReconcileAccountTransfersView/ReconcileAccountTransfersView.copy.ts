export const RECONCILE_ACCOUNT_TRANSFERS_VIEW_COPY = {
  buyFrom: ({ account }: { account: string }) => `Invest from ${account}`,
  deletedAccount: "Deleted account",
  emptyState: {
    buy: "No transfers needed: every account is at its target once you've invested.",
    none: "No transfers needed: every account is at its target.",
    sell: "No transfers needed: every account is at its target once you've sold.",
  },
  hub: ({ account }: { account: string }) =>
    `Every transfer goes to or from ${account}, your primary account.`,
  hubChosenHint: "The account you chose to move money through.",
  hubInferredHint:
    "Your Everyday account with the highest target (with no Everyday account, the account with the highest target), so each other account needs a link to it alone.",
  nothingToMove: {
    buy: "Nothing to move: once you've invested, no account has cash to spare.",
    none: "Nothing to move: no account has cash to spare.",
    sell: "Nothing to move: even once you've sold, no account has cash to spare.",
  },
  sellInto: ({ account }: { account: string }) => `Sell into ${account}`,
  transfer: ({ from, to }: { from: string; to: string }) => `${from} → ${to}`,
} as const;
