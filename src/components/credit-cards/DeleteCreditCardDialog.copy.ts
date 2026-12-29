import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const EVERYDAY =
  ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.ShortTerm];

export const DELETE_CREDIT_CARD_DIALOG_COPY = {
  cancelButton: "Cancel",
  chargedExpenses: (count: number) =>
    count === 1
      ? `This Bill is charged to it and will count toward ${EVERYDAY} instead:`
      : `These Bills are charged to it and will count toward ${EVERYDAY} instead:`,
  confirmButton: "Delete",
  deleteError: "Failed to delete credit card. Please try again.",
  deletingButton: "Deleting…",
  expensesUnavailable: `Any Bills charged to it will count toward ${EVERYDAY} instead.`,
  message: (name: string) =>
    `Are you sure you want to delete "${name}"? This action cannot be undone.`,
  title: "Delete credit card",
} as const;
