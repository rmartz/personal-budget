export const RECONCILE_CASH_TIERS_VIEW_COPY = {
  /** The parts of an account's target, each shown only when it has one. */
  billsPart: ({ amount }: { amount: string }) => `Bills ${amount}`,
  current: "Current",
  deletedAccount: "Deleted account",
  floatPart: ({ amount }: { amount: string }) => `Reserve ${amount}`,
  heldPart: ({ amount }: { amount: string }) => `Set aside ${amount}`,
  noBalance: "—",
  primary: "Primary",
  primaryHint: "Every transfer goes to or from this account.",
  target: "Target",
  tier: "Tier",
} as const;
