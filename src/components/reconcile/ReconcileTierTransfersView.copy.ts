import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";

export const RECONCILE_TIER_TRANSFERS_VIEW_COPY = {
  emptyState: {
    buy: "No transfers needed.",
    none: "No transfers needed.",
    sell: "No transfers needed.",
  },
  nothingToMove: {
    buy: "Nothing to move: no tier has cash to spare.",
    none: "Nothing to move: no tier has cash to spare.",
    sell: "Nothing to move: no tier has cash to spare.",
  },
  /** The account types' names, as the Accounts page shows them. */
  tierLabel: ACCOUNTS_PAGE_COPY.tierLabels,
  transferArrow: "→",
} as const;
