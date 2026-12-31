export const BILL_DUE_LINE_COPY = {
  dueLabel: ({ amount, day }: { amount: string; day: string }) =>
    `${amount} due ${day}`,
  estimatedDueLabel: ({ amount, day }: { amount: string; day: string }) =>
    `About ${amount} due ${day}`,
  overdrawsWarning:
    "The Ledger's cash would go below zero when this payment is made.",
} as const;
