export const RESTORE_DATA_COPY = {
  cancelButton: "Cancel",
  chooseFileButton: "Restore from a file…",
  confirmButton: "Replace all my data",
  confirmDescription: (exportedAt: string) =>
    `Restoring replaces everything in your account with this file's contents, exported ${exportedAt}. This can't be undone.`,
  confirmExportHint:
    "If you might want your current data back, export it first.",
  confirmTitle: "Replace all your data?",
  description:
    "Replace all of your data with an export file. Everything currently in your account is overwritten.",
  exportFirstButton: "Export current data first",
  failure: {
    failed:
      "The restore didn't complete. Reload the page to check your data, then try again.",
    "not-an-export": "That file isn't a data export from this app.",
    "not-json": "That file isn't a data export: it isn't JSON.",
    "too-large": "That file is over the 4 MB limit.",
    unstorable:
      "That file has data the database can't store, so nothing was restored.",
    "unsupported-version":
      "That export is from a version of the app that can't be restored here.",
  },
  restored: (exportedAt: string) =>
    `Your data was restored from the export taken ${exportedAt}.`,
  restoring: "Restoring…",
} as const;
