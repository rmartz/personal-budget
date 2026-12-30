export const RECONCILE_CLOSED_BILLS_COPY = {
  estimatedHint: "The month closed with the expected amount.",
  estimatedMarker: "est.",
  /** After a payment that Everyday held only part of. */
  heldMarker: ({ held }: { held: string }) => `Held ${held} of`,
  paidHint: "Already paid, so Everyday held no cash for it.",
  paidMarker: "Paid",
} as const;
