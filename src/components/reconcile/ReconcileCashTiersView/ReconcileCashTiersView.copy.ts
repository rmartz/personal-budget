export const RECONCILE_CASH_TIERS_VIEW_COPY = {
  current: "Current",
  deletedAccount: "Deleted account",
  /** On a tier's target that includes a tier with no accounts (#1213). */
  includesTier: ({ tier }: { tier: string }) =>
    `Includes the ${tier} target, since there's no ${tier} Account.`,
  includesTiers: ({ first, second }: { first: string; second: string }) =>
    `Includes the ${first} and ${second} targets, since neither has an Account.`,
  noBalance: "—",
  primary: "Primary",
  primaryHint: "Every transfer goes to or from this account.",
  target: "Target",
  tier: "Tier",
} as const;
