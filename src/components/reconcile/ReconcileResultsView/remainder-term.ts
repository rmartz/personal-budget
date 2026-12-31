import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import type { CashBreakdown } from "@/lib/reconciliation/cash-breakdown";

/**
 * What the cash left after the Ledgers' is called. It is all unallocated unless
 * the card takes something off it first; money a Ledger counts as invested
 * (#1368) is in a Ledger, so it can't be "not yet" in one.
 */
export function remainderTerm({
  notInvested,
  scheduled,
}: Pick<CashBreakdown, "notInvested" | "scheduled">) {
  if (notInvested !== undefined) {
    return { hint: COPY.notInLedgerHint, label: COPY.afterLedgerCash };
  }
  return scheduled === undefined
    ? { hint: COPY.unallocatedCashHint, label: COPY.unallocatedCash }
    : { hint: COPY.notInLedgerHint, label: COPY.notInLedger };
}
