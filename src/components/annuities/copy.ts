export const ANNUITY_CARD_COPY = {
  balanceTrendChartPlaceholder: "Balance trend chart",
  balanceTrendNowLabel: "Now",
  balanceTrendPaymentsRemainingCount: (count: number) =>
    count === 1 ? "1 payment left" : `${String(count)} payments left`,
  balanceTrendPayoffLabel: "Payments remaining",
  balanceTrendPlaceholderValue: "—",
  balanceTrendStartedLabel: "Started",
  balanceTrendTitle: (annuityName: string) =>
    `Balance trend · ${annuityName} principal`,
  columnBalance: "Balance",
  columnInterest: "Interest",
  columnMonth: "Month",
  columnPayment: "Payment",
  columnPrincipal: "Principal",
  deleteAriaLabel: "Delete annuity",
  editAriaLabel: "Edit annuity",
  monthlyModeFlatSublabel: "monthly · Flat",
  monthlyModePVDerivedSublabel: "monthly · PV-derived",
  paymentHistoryEmpty: "No payment history yet.",
  paymentHistoryTitle: (annuityName: string) =>
    `${annuityName} · payment history`,
  principalLabel: "Principal",
  selectAriaLabel: (name: string) => `Select ${name}`,
  termRemainingIndefinite: "Ongoing",
  termRemainingLabel: "Term remaining",
  termRemainingMonths: (months: number) => {
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    if (years > 0 && remainingMonths > 0) {
      return `${String(years)} yr ${String(remainingMonths)} mo left`;
    } else if (years > 0) {
      return `${String(years)} yr left`;
    } else {
      return `${String(remainingMonths)} mo left`;
    }
  },
} as const;

export const ANNUITY_LIST_COPY = {
  activeEmptyMessage: "No active annuities. Every annuity here has finished.",
  activeTab: (count: number) => `Active Annuities (${String(count)})`,
  emptyStateMessage: "You don't have any annuities.",
  finishedEmptyMessage:
    "No finished annuities yet. An annuity moves here once its term ends.",
  finishedTab: (count: number) => `Finished Annuities (${String(count)})`,
  loadError: "Couldn't load your annuities. Refresh the page to try again.",
  paymentsLoadError:
    "Couldn't load this annuity's payments. Refresh the page to try again.",
  summaryLine: (count: number, total: string) =>
    `${String(count)} active · ${total} / month total`,
  title: "Annuities",
} as const;

export const DELETE_ANNUITY_DIALOG_COPY = {
  cancelButton: "Cancel",
  confirmButton: "Delete",
  confirmMessage: (name: string) =>
    `Are you sure you want to permanently delete "${name}"? This cannot be undone.`,
  deleteError: "Failed to delete annuity. Please try again.",
  deletingButton: "Deleting…",
  title: "Delete Annuity",
} as const;

export const EDIT_ANNUITY_DIALOG_COPY = {
  cancelButton: "Cancel",
  monthlyAmountInvalidError: "Monthly amount must be a positive number.",
  monthlyAmountLabel: "Monthly amount",
  monthlyAmountPlaceholder: "e.g. 150.00",
  nameLabel: "Name",
  namePlaceholder: "e.g. Car loan",
  nameRequiredError: "Name is required.",
  savingButton: "Saving…",
  submitButton: "Save changes",
  submitError: "Failed to save changes. Please try again.",
  title: "Edit Annuity",
} as const;
