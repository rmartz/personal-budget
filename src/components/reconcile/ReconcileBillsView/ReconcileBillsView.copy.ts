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
  paidAriaLabel: ({ day, name }: { day: string; name: string }) =>
    `Paid: ${name} on ${day}`,
  paidLabel: "Paid",
} as const;
