export const RECONCILE_BILLS_VIEW_COPY = {
  amountAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Amount for ${name} on ${day}`,
  dueIn: ({ from, to }: { from: string; to: string }) =>
    `Bills due ${from} – ${to}`,
  estimatedHint: "The Bill's estimate until you enter this payment's amount.",
  estimatedMarker: "est.",
  heading: "Bills",
  noneDueIn: ({ from, to }: { from: string; to: string }) =>
    `No Bills due ${from} – ${to}`,
  paymentDetail: ({ day, ledger }: { day: string; ledger: string }) =>
    `${day} · ${ledger}`,
  viewAriaLabel: ({ name }: { name: string }) => `View ${name}`,
  viewLink: "View",
} as const;
