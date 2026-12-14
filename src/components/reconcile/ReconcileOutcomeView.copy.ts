import { INVESTMENTS_VIEW_COPY } from "@/components/investments/copy";

export const RECONCILE_OUTCOME_VIEW_COPY = {
  enterMissingToUpdate:
    "Enter the missing values below and save the month to update it to your current setup.",
  noLedgers: INVESTMENTS_VIEW_COPY.noLedgers,
  savedResultDiffers:
    "Showing the result saved for this month. With your current setup and today's calculation, it would be different.",
  saveToUpdate: "Save the month to update it to your current setup.",
} as const;
