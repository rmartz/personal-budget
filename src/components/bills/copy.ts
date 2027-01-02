/**
 * What the app calls the feature (#1418): the full name wherever it fits at a
 * phone's width, else the short one. One record is always a "Bill".
 */
export const BILLS_NAME_COPY = {
  full: "Bills and Subscriptions",
  short: "Bills",
} as const;

/** What a Bill costs a month (`costText`). */
export const BILL_COST_COPY = {
  averages: ({ amount }: { amount: string }) => `Avg. ${amount} a month`,
} as const;

/** What a Bill collects a month (`fundingText`). */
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
  /** On one line with how often it repeats, as its Ledger's row has it. */
  repeatAboutMonthly: ({
    amount,
    repeat,
  }: {
    amount: string;
    repeat: string;
  }) => `${repeat}, about ${amount} a month`,
  repeatAboutMonthlyUntil: ({
    amount,
    month,
    repeat,
    then,
  }: {
    amount: string;
    month: string;
    repeat: string;
    then: string;
  }) => `${repeat}, about ${amount} a month until ${month}, then ${then}`,
} as const;

/** What pays a Bill (`paidFromText`). */
export const BILL_PAID_FROM_COPY = {
  account: ({ account }: { account: string }) => `Paid from ${account}`,
  card: ({ card }: { card: string }) => `Charged to ${card}`,
  /** A Bill that names no account is paid from the Primary (#1212). */
  primary: "Paid from Primary account",
  unknownCard: "Charged to a card",
} as const;
