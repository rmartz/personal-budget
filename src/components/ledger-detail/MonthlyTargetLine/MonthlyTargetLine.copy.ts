export const MONTHLY_TARGET_LINE_COPY = {
  amountAMonth: ({ amount }: { amount: string }) => `${amount} a month`,
  bills: {
    hint: "The larger of this month's and next month's totals. Deposits don't change it.",
    label: "Estimated set-aside for Bills:",
  },
  budgets: {
    hint: "The total of each Budget's monthly amount. Deposits don't change it.",
    label: "Estimated set-aside for Budgets:",
  },
} as const;
