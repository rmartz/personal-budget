import { DEFAULT_LEDGER_NAME } from "@/lib/ledgers/default-ledger";

export const CREATE_LEDGER_DIALOG_COPY = {
  cancelButton: "Cancel",
  createButton: "Creating…",
  nameLabel: "Name",
  namePlaceholder: "e.g. Everyday Spending",
  nameRequiredError: "Name is required.",
  retryButton: "Try again",
  startingHint:
    "Money already set aside for this ledger, as cash and already invested. Enter negative cash if it starts out owing money. It counts as a one-off, so it doesn't speed up goal projections.",
  submitButton: "Create ledger",
  submitError: "Failed to create ledger. Please try again.",
  title: "New Ledger",
  unclearError:
    "We couldn't confirm the ledger was created. Try again to finish creating it, or cancel.",
} as const;

export const EDIT_LEDGER_DIALOG_COPY = {
  cancelButton: "Cancel",
  dialogTitle: "Edit Ledger",
  editAriaLabel: ({ name }: { name: string }) => `Edit ${name}`,
  nameLabel: "Name",
  namePlaceholder: "e.g. Everyday Spending",
  nameRequired: "Name is required.",
  saveButton: "Save",
  startingHint:
    "What the ledger started with; cash is negative if it started out owing money. You can change it until the month it was created in ends.",
  submitError: "Failed to save. Please try again.",
} as const;

export const LEDGER_LIST_ITEM_COPY = {
  activityAriaLabel: (amount: string, date: string) =>
    `Last activity ${amount} on ${date}`,
  activityNone: "—",
  activityNoneAriaLabel: "No activity",
  deleteCancelButton: "Cancel",
  deleteConfirmButton: "Delete",
  deleteConfirmDescription:
    "This will permanently delete this ledger and all its associated transactions and goals. This action cannot be undone.",
  deleteConfirmTitle: "Delete ledger?",
  deleteMenuLabel: "Delete",
  deleteOnlyLedgerNote: `This is your only ledger, so a new, empty one named “${DEFAULT_LEDGER_NAME}” will replace it.`,
  goalsNone: "—",
  overflowMenuLabel: "More options",
} as const;

export const LEDGER_LIST_MOBILE_ITEM_COPY = {
  cash: (amount: string) => `${amount} cash`,
  goals: (count: number) =>
    `${String(count)} ${count === 1 ? "goal" : "goals"}`,
  invested: (amount: string) => ` · ${amount} inv`,
} as const;

export const OVERSPENT_LABEL_COPY = {
  label: "Overspent",
} as const;

export const LEDGERS_PAGE_COPY = {
  addLedgerButton: "Add ledger",
  capUsageBarLabel: (name: string) => `Cash cap usage for ${name}`,
  columnActivity: "Activity",
  columnCapUsage: "Cap usage",
  columnCash: "Cash",
  columnGoals: "Goals",
  columnInvestment: "Investment",
  columnLedger: "Ledger",
  columnTotal: "Total",
  headerSummary: (count: number, total: string) =>
    `${String(count)} active · ${total} total`,
  importButton: "Import",
  ledgerCount: ({ count }: { count: number }) =>
    count === 1 ? "1 ledger" : `${String(count)} ledgers`,
  loadError: "Couldn't load your ledgers. Refresh the page to try again.",
  loadingMessage: "Loading ledgers…",
  mobileTotalLabel: "Total",
  noCashCapLabel: "no cash cap",
  title: "Ledgers",
} as const;
