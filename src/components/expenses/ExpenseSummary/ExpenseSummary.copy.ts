export const EXPENSE_SUMMARY_COPY = {
  chargedTo: (cardName: string) => `Charged to ${cardName}`,
  chargedToUnknownCard: "Charged to a card",
  detail: (countsAs: string, typicalAmount: string) =>
    `${countsAs} · ${typicalAmount}`,
  /** An expense that names no account is paid from the Primary (#1212). */
  notChargedToCard: "Paid from your Primary account",
  paidFrom: ({ account }: { account: string }) => `Paid from ${account}`,
} as const;
