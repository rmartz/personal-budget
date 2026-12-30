export const RECONCILE_BILLS_VIEW_COPY = {
  amountAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Amount for ${name} on ${day}`,
  estimatedHint: "The Bill's estimate until you enter this payment's amount.",
  estimatedMarker: "est.",
  heading: "Bills",
  noneDueIn: ({ month }: { month: string }) => `No Bills due in ${month}.`,
  upcomingHeading: "Upcoming Bills",
  upcomingNote: ({ dueIn, month }: { dueIn: string; month: string }) =>
    `Estimates for ${dueIn}. They aren't closed with ${month}.`,
} as const;
