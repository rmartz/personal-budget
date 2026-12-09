export const RECONCILE_SAVE_BAR_VIEW_COPY = {
  incompleteNote: "The result is saved once every value is entered.",
  notSaved: "Not saved yet",
  save: "Save month",
  saveError: "Couldn't save this month. Try again.",
  saved: (when: string) => `Saved ${when}`,
  saving: "Saving…",
  unsavedChanges: "Unsaved changes",
} as const;
