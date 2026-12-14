export const RECONCILE_SAVED_ELSEWHERE_VIEW_COPY = {
  actionKeepEntries: "Keep my values",
  actionUseSaved: "Use the saved values",
  heading: "This month was saved somewhere else",
  hint: "It was saved in another tab or on another device after you opened it here. Keep your values to save them over that version, or use the saved values and lose your changes here.",
  savedAt: (when: string) => `Saved there ${when}`,
} as const;
