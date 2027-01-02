import { BILLS_NAME_COPY } from "@/components/bills/copy";

export const BILL_DETAIL_VIEW_COPY = {
  backLink: "Back to Bills and Subscriptions",
  breadcrumbParent: BILLS_NAME_COPY.short,
  editButton: "Edit",
  editPaymentAriaLabel: ({ day }: { day: string }) => `Edit payment: ${day}`,
  estimatedHint: "The Bill's estimate until the payment is edited.",
  estimatedMarker: "est.",
  loadError: "Couldn't load this Bill. Refresh the page to try again.",
  loading: "Loading Bill…",
  noPayments: "No payments yet.",
  notFoundDescription: "It may have been deleted.",
  notFoundTitle: "Bill not found",
  paymentGoneError:
    "This payment is no longer on its Ledger. Refresh the page to see the latest.",
  paymentsReadOnly:
    "Couldn't load this Bill's Ledger. Refresh the page to edit its payments.",
  paymentsTitle: "Payments",
  scheduledMarker: "Scheduled",
  skipError: "The payment couldn't be skipped. Try again.",
} as const;
