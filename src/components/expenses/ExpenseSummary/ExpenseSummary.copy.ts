import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

export const EXPENSE_SUMMARY_COPY = {
  chargedTo: (cardName: string) => `Charged to ${cardName}`,
  chargedToUnknownCard: "Charged to a card",
  detail: (countsAs: string, typicalAmount: string) =>
    `${countsAs} · ${typicalAmount}`,
  /** An expense not charged to a card is paid from Everyday cash. */
  notChargedToCard:
    ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.ShortTerm],
  paidFrom: ({ account }: { account: string }) => `Paid from ${account}`,
} as const;
