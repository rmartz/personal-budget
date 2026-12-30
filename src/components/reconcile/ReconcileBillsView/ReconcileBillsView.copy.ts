export const RECONCILE_BILLS_VIEW_COPY = {
  amountAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Amount for ${name} on ${day}`,
  estimatedHint: "The Bill's estimate until you enter this payment's amount.",
  estimatedMarker: "est.",
  heading: "Bills",
  holdsUntilPaid:
    "Everyday holds Bills until they're Paid. One due before the day you entered its Account's balance counts as Paid.",
  nearbyHeading: "Bills just outside the month",
  nearbyHint:
    "Everyday also holds these because they may be due before you next reconcile.",
  paidAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Paid: ${name} on ${day}`,
  paidLabel: "Paid",
  /** Under a nearby Bill its Ledger and the cash left don't cover yet. */
  partlyHeld: ({ held, missing }: { held: string; missing: string }) =>
    `Everyday holds ${held}. ${missing} is still to come.`,
} as const;
