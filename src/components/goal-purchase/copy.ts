export const GOAL_PURCHASE_PAGE_COPY = {
  errorMessage: "Failed to load goal. Please try again later.",
  goalNotFoundMessage: "This goal could not be found.",
  ledgerNotFoundMessage: "The associated ledger could not be found.",
} as const;

export const GOAL_PURCHASE_VIEW_COPY = {
  breadcrumbParent: "Goals",
  fundButton: "Fund goal",
  tagline: "What this Goal has funded and spent.",
  targetSummary: ({ target }: { target: string }) => `${target} target`,
} as const;

export const GOAL_FUNDING_HISTORY_COPY = {
  empty: "No funding yet.",
  ledger: "From the Ledger",
  less: "Less",
  moved: "Moved in with its funding",
  opening: "Already saved",
  returned: "Returned to the Ledger",
  share: "Share of Ledger deposits",
  title: "Funding History",
} as const;

export const GOAL_OVERVIEW_COPY = {
  eta: ({ month }: { month: string }) => `Expected to be funded by ${month}.`,
  etaSource: "From the Ledger's monthly deposits, less what its Budgets take.",
  fillNote: "Higher-priority Goals take more of each Ledger deposit.",
  noHistory:
    "An expected date shows once this Ledger has deposits from an earlier month.",
  noHistorySource: "One-off deposits and deposits for one Goal don't count.",
  noRate: "No expected date yet: this Ledger's Budgets take all its deposits.",
  unspentBeyondCash: "Unspent funding is more than the Ledger's cash.",
  unspentBeyondCashSource: ({ cash }: { cash: string }) =>
    `The Ledger has ${cash} in cash. Spending it all draws on Investments.`,
} as const;

export const GOAL_PURCHASE_SUMMARY_COPY = {
  emptyPurchases: "Nothing spent on this Goal yet.",
  purchasesTitle: "Purchases",
  purchaseTitle: "Purchase",
} as const;

export const GOAL_PURCHASE_HISTORY_COPY = {
  deleteError: "The purchase couldn't be deleted. Please try again.",
} as const;

export const GOAL_PURCHASE_ROW_COPY = {
  deleteButtonLabel: (purchase: string) => `Delete purchase: ${purchase}`,
  editButtonLabel: (purchase: string) => `Edit purchase: ${purchase}`,
  unlinkedPurchase: (day: string) => `${day} · Not in the ledger`,
} as const;

export const CLOSE_GOAL_DIALOG_COPY = {
  cancelButton: "Keep open",
  confirmButton: "Close goal",
  description: (goalName: string) =>
    `${goalName} moves to Closed Goals. You can reopen it later.`,
  owedFunding: (amount: string) =>
    `It spent ${amount} ahead of funding, which later deposits make up.`,
  releasedFunding: (amount: string) =>
    `Its ${amount} of unspent funding goes back to the Ledger.`,
  submitError: "Something went wrong. Please try again.",
  title: "Close this goal?",
  triggerButton: "Close goal",
} as const;

export const CLOSED_GOAL_NOTICE_COPY = {
  closedOn: (day: string) => `Closed on ${day}.`,
  reopenButton: "Reopen goal",
  reopenHint: "Reopen it to record another purchase.",
  submitError: "Something went wrong. Please try again.",
} as const;

export const GOAL_PURCHASE_FORM_COPY = {
  amountError: "Please enter a valid amount greater than zero.",
  amountLabel: "Amount",
  cancelButton: "Cancel",
  dateError: "Please enter a valid date.",
  dateLabel: "Date purchased",
  expenseNote: (ledgerName: string) =>
    `Records a one-time spend from ${ledgerName}.`,
  notesLabel: "Notes",
  notesPlaceholder: "e.g. Booking reference",
  submitButton: "Record",
  submitClosingButton: "Record and close goal",
  submitError: "Something went wrong. Please try again.",
  summaryLabel: "Summary",
  summaryPlaceholder: "e.g. Flights to Lisbon",
  title: "Record a purchase",
} as const;

export const GOAL_PURCHASE_WARNING_COPY = {
  message: (cash: string) =>
    `This Ledger has only ${cash} in cash. The rest draws on Investments or goes below zero.`,
} as const;

export const GOAL_SIBLING_PROJECTIONS_COPY = {
  columnGoal: "Goal",
  columnNewEta: "Once this Goal is done",
  columnPriorEta: "Expected now",
  etaPlaceholder: "—",
  footer: "Based on the Ledger's monthly deposits.",
  noRate: "No date: this Ledger's Budgets take all its deposits.",
  title: "Other Goals in This Ledger",
} as const;
