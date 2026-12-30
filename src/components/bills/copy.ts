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

/** What pays a Bill (`paidFromText`). */
export const BILL_PAID_FROM_COPY = {
  account: ({ account }: { account: string }) => `Paid from ${account}`,
  card: ({ card }: { card: string }) => `Charged to ${card}`,
  /** A Bill that names no account is paid from the Primary (#1212). */
  primary: "Paid from your Primary account",
  unknownCard: "Charged to a card",
} as const;
