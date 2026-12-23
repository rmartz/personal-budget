export const RESTORE_CONFIRM_COPY = {
  cancelButton: "Cancel",
  confirmButton: "Replace all my data",
  description: (exportedAt: string) =>
    `Replaces all your data with this export from ${exportedAt}. This can't be undone.`,
  exported: (filename: string) =>
    `Your current data is downloading as ${filename}.`,
  exportError:
    "Your current data could not be exported. Try again before replacing it.",
  exportFirstButton: "Export first",
  exportHint: "If you might want your current data back, export it first.",
  exporting: "Exporting…",
  title: "Replace all your data?",
} as const;
