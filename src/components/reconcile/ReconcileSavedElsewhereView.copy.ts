export const RECONCILE_SAVED_ELSEWHERE_VIEW_COPY = {
  actionKeepEdits: "Keep my changes",
  actionUseSaved: "Use the saved values",
  heading: "This month was saved somewhere else",
  hint: "It was saved in another tab or on another device while you were changing values here. Keep your changes and take every other value from that version, or use that version and lose your changes.",
  savedAt: (when: string) => `Saved there ${when}`,
} as const;
