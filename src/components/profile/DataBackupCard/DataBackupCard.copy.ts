export const DATA_BACKUP_COPY = {
  description: "Download all your data as one JSON file.",
  exportButton: "Export my data",
  exported: (filename: string) => `Your export is downloading as ${filename}.`,
  exportError: "The export could not be downloaded. Please try again.",
  exporting: "Exporting…",
  exportTooLarge:
    "Your data is over the 4 MB export limit, so trying again won't help.",
  title: "Your data",
} as const;
