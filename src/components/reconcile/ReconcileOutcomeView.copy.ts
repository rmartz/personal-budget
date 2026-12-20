import { INVESTMENTS_VIEW_COPY } from "@/components/investments/copy";

export const RECONCILE_OUTCOME_VIEW_COPY = {
  ledgersUnused: INVESTMENTS_VIEW_COPY.ledgersUnused,
  refreshFailed:
    "Couldn't refresh this month's figures, so they may be out of date. Reload the page to try again.",
} as const;
