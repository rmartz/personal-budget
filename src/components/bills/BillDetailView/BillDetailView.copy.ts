import { BILLS_NAME_COPY } from "@/components/bills/copy";

export const BILL_DETAIL_VIEW_COPY = {
  backLink: "Back to Bills and Subscriptions",
  breadcrumbParent: BILLS_NAME_COPY.short,
  editButton: "Edit",
  estimatedHint: "The Bill's estimate until the payment is edited.",
  estimatedMarker: "est.",
  loadError: "Couldn't load this Bill. Refresh the page to try again.",
  loading: "Loading Bill…",
  noPayments: "No payments yet.",
  notFoundDescription: "It may have been deleted.",
  notFoundTitle: "Bill not found",
  paymentsTitle: "Payments",
  scheduledMarker: "Scheduled",
} as const;
