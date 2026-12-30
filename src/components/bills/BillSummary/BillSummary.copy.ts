export const BILL_SUMMARY_COPY = {
  chargedTo: ({ card }: { card: string }) => `Charged to ${card}`,
  chargedToUnknownCard: "Charged to a card",
  paidFrom: ({ account }: { account: string }) => `Paid from ${account}`,
  /** A Bill that names no account is paid from the Primary (#1212). */
  paidFromPrimary: "Paid from your Primary account",
  repeats: ({ amount, repeat }: { amount: string; repeat: string }) =>
    `${repeat} · ${amount}`,
  setAside: ({ amount }: { amount: string }) => `${amount} set aside`,
} as const;
