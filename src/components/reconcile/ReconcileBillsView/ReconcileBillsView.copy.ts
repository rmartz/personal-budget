import { BILLS_NAME_COPY } from "@/components/bills/copy";

export const RECONCILE_BILLS_VIEW_COPY = {
  amountAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Amount for ${name} on ${day}`,
  costConfirmAriaLabel: ({
    amount,
    day,
    name,
  }: {
    amount: string;
    day: string;
    name: string;
  }) => `It was ${amount}: ${name} on ${day}`,
  costConfirmButton: ({ amount }: { amount: string }) => `It was ${amount}`,
  costNeeded: "Enter the actual amount",
  costNeededStatus: ({ day, name }: { day: string; name: string }) =>
    `Enter the actual amount for ${name} on ${day}`,
  estimatedHint: "The Bill's estimate until you enter this payment's amount.",
  estimatedMarker: "est.",
  heading: BILLS_NAME_COPY.full,
  holdsUntilPaid:
    "Everyday holds Bills until they're Paid and out of their Account's balance. One due before the day you entered that balance counts as Paid.",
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
    investedAndNotCovered: ({
      held,
      invested,
      notCovered,
    }: {
      held: string;
      invested: string;
      notCovered: string;
    }) =>
      `Everyday holds ${held}. ${invested} is invested in its Ledger and ${notCovered} isn't covered.`,
    notCovered: ({ held, notCovered }: { held: string; notCovered: string }) =>
      `Everyday holds ${held}. ${notCovered} isn't covered.`,
  },
} as const;
