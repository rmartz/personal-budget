export const RECONCILE_BILLS_VIEW_COPY = {
  amountAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Amount for ${name} on ${day}`,
  earlierHeading: "Earlier Bills",
  estimatedHint: "The Bill's estimate until you enter this payment's amount.",
  estimatedMarker: "est.",
  heading: "Bills",
  /** A payment due before its account's balance was entered. */
  inBalance: "In balance",
  inBalanceHint:
    "Due before the day you entered the account's balance, so it isn't counted again.",
  noneDueIn: ({ month }: { month: string }) => `No Bills due in ${month}.`,
  notCovered: "Not yet",
  notCoveredHint:
    "Not counted yet. It is due after the month the account's balance covers.",
  otherMonthNote: ({ dueIn, month }: { dueIn: string; month: string }) =>
    `Estimates for ${dueIn}. They affect ${month}'s balances but aren't closed with it.`,
  upcomingHeading: "Upcoming Bills",
} as const;
