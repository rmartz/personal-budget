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
  /** Under a nearby Bill its Ledger's cash and the cash left don't cover. */
  partlyHeld: {
    invested: ({ held, invested }: { held: string; invested: string }) =>
      `Everyday holds ${held}. ${invested} is invested in its Ledger.`,
    investedAndToCome: ({
      held,
      invested,
      toCome,
    }: {
      held: string;
      invested: string;
      toCome: string;
    }) =>
      `Everyday holds ${held}. ${invested} is invested in its Ledger and ${toCome} is still to come.`,
    toCome: ({ held, toCome }: { held: string; toCome: string }) =>
      `Everyday holds ${held}. ${toCome} is still to come.`,
  },
} as const;
