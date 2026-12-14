export const RECONCILE_SAVE_BAR_VIEW_COPY = {
  incompleteNote: "The result is saved once every value is entered.",
  notSaved: "Not saved yet",
  resultNowAvailable:
    "This month was saved without a result. Save to store the result from today's setup.",
  save: "Save month",
  saveConflict:
    "Nothing was saved, because this month has been saved again since you opened it. Check the values, then save again if you need to.",
  saveError: "Couldn't save this month. Try again.",
  saved: (when: string) => `Saved ${when}`,
  saving: "Saving…",
  unsavedChanges: "Unsaved changes",
} as const;
