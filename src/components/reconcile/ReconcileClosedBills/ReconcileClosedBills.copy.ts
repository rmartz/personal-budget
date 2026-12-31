export const RECONCILE_CLOSED_BILLS_COPY = {
  estimatedHint: "The month closed with the expected amount.",
  estimatedMarker: "est.",
  /** Before the amount of a payment that Everyday held only part of. */
  heldMarker: ({ held }: { held: string }) => `${held} held`,
  paidHeldHint:
    "Everyday still held its cash because its Account's balance was from before it was marked Paid.",
  paidHint: "Already paid, so Everyday held no cash for it.",
  paidMarker: "Paid",
} as const;
