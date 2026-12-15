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
  fundedBeyondCash: (cash: string) =>
    `More than the ledger's ${cash} in cash. Spending all of it now would draw on the ledger's investments, if it has any, and leave it overspent for whatever they can't cover.`,
  fundedLabel: "Still funded",
  leftToFundLabel: "Left to fund",
  purchasesTitle: "Purchases so far",
  spentLabel: "Spent so far",
  unlinkedPurchase: (day: string) => `${day} · Not in the ledger`,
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
  expenseNote: (ledgerName: string) =>
    `Will record an expense in ${ledgerName}`,
  finalPurchaseHint: "The goal closes once this purchase is recorded.",
  finalPurchaseLabel: "This is the final purchase",
  noteLabel: "Note",
  notePlaceholder: "e.g. Studio Display refurb…",
  partialPurchaseHint:
    "The goal stays open for more purchases. Mark it done when you're finished.",
  submitButton: "Record purchase",
  submitError: "Something went wrong. Please try again.",
  submitFinalButton: "Record and close goal",
} as const;

export const GOAL_PURCHASE_WARNING_COPY = {
  description: (cash: string) =>
    `This ledger has ${cash} in cash. The rest of this purchase draws on its investments, if it has any, and whatever they can't cover leaves the ledger overspent until a deposit repays it.`,
  title: "Not enough cash for this purchase",
} as const;

export const GOAL_SIBLING_PROJECTIONS_COPY = {
  columnGoal: "Goal",
  columnNewEta: "New ETA",
  columnPriorEta: "Was",
  etaPlaceholder: "—",
  footer:
    "Recalculated using current Zipf weights and the ledger's monthly allocation.",
  title: "Sibling Goals · Projected Funding Once This Goal Is Done",
} as const;
