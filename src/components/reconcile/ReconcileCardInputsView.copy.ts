import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const EVERYDAY =
  ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.ShortTerm];
const SAVINGS =
  ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.Reserve];

export const RECONCILE_CARD_INPUTS_VIEW_COPY = {
  assumedTotalHint:
    "No total entered, so the statement balance is used. Enter the total if there are charges since the statement.",
  assumedTotalMarker: "est.",
  heading: "Credit cards",
  hint: `The statement balance counts toward ${EVERYDAY}. Anything above it counts toward ${SAVINGS}, for the next bill. If the total balance is the lower one, some of the statement is already paid: only what you still owe counts toward ${EVERYDAY}, and nothing toward ${SAVINGS}. A blank total counts as the statement balance.`,
  statementBalanceAriaLabel: (name: string) => `Statement balance for ${name}`,
  statementBalanceLabel: "Statement balance",
  totalBalanceAriaLabel: (name: string) => `Total balance for ${name}`,
  totalBalanceLabel: "Total balance",
} as const;
