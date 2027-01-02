export const RECONCILE_CASH_TIERS_VIEW_COPY = {
  bills: ({ amount }: { amount: string }) => `Bills ${amount}`,
  creditCardReserve: ({ amount }: { amount: string }) =>
    `Credit card reserve ${amount}`,
  creditCards: ({ amount }: { amount: string }) => `Credit cards ${amount}`,
  current: "Current",
  deletedAccount: "Deleted account",
  noBalance: "—",
  primary: "Primary",
  primaryHint: "Every transfer goes to or from this account.",
  primaryInferred: "Primary, picked by Reconcile",
  primaryInferredHint:
    "Every transfer goes through it. It can change with a balance: pin it on Accounts to keep it.",
  target: "Target",
  tier: "Tier",
} as const;
