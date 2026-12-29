export const BILL_FUNDING_COPY = {
  aboutMonthly: ({ amount }: { amount: string }) => `About ${amount} a month`,
  aboutMonthlyUntil: ({
    amount,
    month,
    then,
  }: {
    amount: string;
    month: string;
    then: string;
  }) => `About ${amount} a month until ${month}, then ${then}`,
} as const;
