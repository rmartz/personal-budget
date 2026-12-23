import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const EVERYDAY =
  ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.ShortTerm];
const SAVINGS =
  ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.Reserve];

export const RECONCILE_CARD_INPUTS_VIEW_COPY = {
  assumedTotalHint: "No total entered, so the statement balance is used.",
  assumedTotalMarker: "est.",
  heading: "Credit cards",
  hint: `The statement is paid from ${EVERYDAY}. Newer charges are held in ${SAVINGS}.`,
  statementBalanceAriaLabel: (name: string) => `Statement balance for ${name}`,
  statementBalanceLabel: "Statement balance",
  totalBalanceAriaLabel: (name: string) => `Total balance for ${name}`,
  totalBalanceLabel: "Total balance",
} as const;
