export const RECONCILE_SAVE_STATUS_VIEW_COPY = {
  lastUpdated: (when: string) => `Last updated ${when}`,
  notEntered: "Nothing entered for this month yet.",
  retry: "Retry",
  saved: "Saved",
  saveFailed: "Couldn't save.",
  saving: "Saving…",
} as const;
