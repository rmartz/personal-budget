interface HoldWords {
  account: string;
  amount: string;
  month: string;
}

export const RECONCILE_BILL_HOLDS_COPY = {
  held: ({ account, amount, month }: HoldWords) =>
    `${account} held ${amount} for ${month}'s Bills`,
  holds: ({ account, amount, month }: HoldWords) =>
    `${account} holds ${amount} for ${month}'s Bills`,
} as const;
