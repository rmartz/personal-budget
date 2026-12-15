export const GOAL_PURCHASE_PAGE_COPY = {
  errorMessage: "Failed to load goal. Please try again later.",
  ledgerNotFoundMessage: "The associated ledger could not be found.",
} as const;

export const GOAL_PURCHASE_VIEW_COPY = {
  breadcrumbParent: "Goals",
  headerPrefix: "Purchases",
  headerSummary: (ledgerName: string, targetAmount: string) =>
    `${ledgerName} · ${targetAmount} target`,
} as const;

export const GOAL_PURCHASE_SUMMARY_COPY = {
  emptyPurchases: "Nothing spent on this goal yet.",
  fundedLabel: "Still funded",
  leftToFundLabel: "Left to fund",
  purchasesTitle: "Purchases so far",
  spentLabel: "Spent so far",
  unlinkedPurchase: "Not in the ledger",
} as const;

export const COMPLETE_GOAL_DIALOG_COPY = {
  cancelButton: "Keep open",
  confirmButton: "Mark done",
  description: (goalName: string) =>
    `${goalName} will be closed. Its purchases stay in the ledger, and no new expense is recorded.`,
  submitError: "Something went wrong. Please try again.",
  title: "Mark this goal done?",
  triggerButton: "Mark goal done",
} as const;

export const GOAL_PURCHASE_FORM_COPY = {
  amountError: "Please enter a valid amount greater than zero.",
  amountLabel: "Amount actually spent",
  amountPrefix: "$",
  cancelButton: "Cancel",
  dateError: "Please enter a valid date.",
  dateLabel: "Date",
  finalPurchaseHint: "The goal closes once this purchase is recorded.",
  finalPurchaseLabel: "This is the final purchase",
  expenseNote: (ledgerName: string) =>
    `Will record an expense in ${ledgerName}`,
  noteLabel: "Note",
  notePlaceholder: "e.g. Studio Display refurb…",
  partialPurchaseHint:
    "The goal stays open for more purchases. Mark it done when you're finished.",
  submitButton: "Record purchase",
  submitFinalButton: "Record and close goal",
  submitError: "Something went wrong. Please try again.",
} as const;

export const GOAL_PURCHASE_WARNING_COPY = {
  description:
    "This ledger does not have enough cash to cover this purchase. The difference comes from its investments, and whatever they can't cover leaves the ledger overspent until a deposit repays it.",
  title: "Insufficient cash in ledger",
} as const;

export const GOAL_SIBLING_PROJECTIONS_COPY = {
  columnGoal: "Goal",
  columnNewEta: "New ETA",
  columnPriorEta: "Was",
  etaPlaceholder: "—",
  footer:
    "Recalculated using current Zipf weights and the ledger's monthly allocation.",
  title: "Sibling Goals · Projected Funding Once Done",
} as const;
