export const DATA_BACKUP_COPY = {
  description:
    "Download everything stored in your account as one JSON file, exactly as it is saved. Keep it as a snapshot of your data.",
  exportButton: "Export my data",
  exported: (filename: string) => `Downloaded ${filename}.`,
  exportError: "The export could not be downloaded. Please try again.",
  exporting: "Exporting…",
  exportTooLarge:
    "Your data is too large to export here, so trying again won't help.",
  title: "Your data",
} as const;
