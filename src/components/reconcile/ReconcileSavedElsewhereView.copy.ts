export const RECONCILE_SAVED_ELSEWHERE_VIEW_COPY = {
  actionKeepEdits: "Keep my changes",
  actionUseSaved: "Use the saved values",
  alreadyInvested: "Already invested this month",
  blank: "blank",
  changesHeading: "Your changes",
  heading: "This month was saved somewhere else",
  hint: "It was saved in another tab or on another device while you were changing values here. Keep your changes and take every other value from that version, or use that version and lose your changes.",
  noChanges: "Nothing you entered differs from that version now.",
  savedAt: (when: string) => `Saved there ${when}`,
  statementBalance: (card: string) => `${card} statement balance`,
  totalBalance: (card: string) => `${card} total balance`,
  valueChange: (label: string, entered: string, saved: string) =>
    `${label}: ${entered} here, ${saved} in the other version`,
} as const;
