export const RECONCILE_BILLS_VIEW_COPY = {
  amountAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Amount for ${name} on ${day}`,
  estimatedHint: "The Bill's estimate until you enter this payment's amount.",
  estimatedMarker: "est.",
  heading: "Bills",
  heldInFull: ({ month }: { month: string }) =>
    `Everyday holds ${month}'s Bills in full until you mark them Paid.`,
  paidAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Paid: ${name} on ${day}`,
  paidLabel: "Paid",
  paidMeaning: "Paid means the money has already left the balance you entered.",
} as const;
