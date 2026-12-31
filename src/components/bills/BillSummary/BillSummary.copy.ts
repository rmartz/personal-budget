export const BILL_SUMMARY_COPY = {
  repeats: ({ amount, repeat }: { amount: string; repeat: string }) =>
    `${repeat} · ${amount}`,
  setAside: ({ amount }: { amount: string }) => `${amount} set aside`,
} as const;
