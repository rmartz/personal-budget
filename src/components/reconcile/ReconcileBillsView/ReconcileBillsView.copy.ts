export const RECONCILE_BILLS_VIEW_COPY = {
  amountAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Amount for ${name} on ${day}`,
  estimatedHint: "The Bill's estimate until you enter this payment's amount.",
  estimatedMarker: "est.",
  heading: "Bills",
  /** A payment made before the balance was entered. */
  inBalance: "In balance",
  inBalanceNote:
    "In balance: paid before you entered the account's balance. It isn't counted again.",
  noneDueIn: ({ month }: { month: string }) => `No Bills due in ${month}.`,
  upcomingHeading: "Upcoming Bills",
  upcomingNote: ({ month, upcoming }: { month: string; upcoming: string }) =>
    `Your balances also cover these ${upcoming} payments at their current amounts. They aren't closed with ${month}.`,
} as const;
