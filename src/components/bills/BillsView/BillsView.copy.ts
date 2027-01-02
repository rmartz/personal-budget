import { BILLS_NAME_COPY } from "@/components/bills/copy";
import { APP_NAME } from "@/lib/app-name";

export const BILLS_VIEW_COPY = {
  addButton: "Add bill",
  deleteAriaLabel: ({ name }: { name: string }) => `Delete ${name}`,
  deleteError: "The Bill couldn't be deleted. Try again.",
  due: ({ day }: { day: string }) => `Due ${day}`,
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  emptyState: "No Bills or Subscriptions yet.",
  estimatedMarker: "est.",
  /** Its Ledger, and how often it repeats when the dialog has a name for that. */
  ledgerAndRepeat: ({
    name,
    repeat,
  }: {
    name: string;
    repeat: string | undefined;
  }) =>
    repeat === undefined ? `${name} Ledger` : `${name} Ledger · ${repeat}`,
  loadError:
    "Couldn't load your Bills and Subscriptions. Refresh the page to try again.",
  loading: "Loading Bills and Subscriptions…",
  pageTitle: `${BILLS_NAME_COPY.full} | ${APP_NAME}`,
  tagline: "What your Ledgers pay on a schedule, such as rent or insurance.",
  title: BILLS_NAME_COPY.full,
} as const;
