import { INVESTMENTS_VIEW_COPY } from "@/components/investments/copy";

export const RECONCILE_OUTCOME_VIEW_COPY = {
  cardsRefreshFailed:
    "Couldn't refresh your credit cards, so they may be out of date. Reload the page to try again.",
  noLedgers: INVESTMENTS_VIEW_COPY.noLedgers,
  savedResultDiffers:
    "Showing the result saved for this month. With your current setup and today's calculation, it would be different.",
  saveToUpdate: "Save the month to update it to your current setup.",
} as const;
