import { RECONCILE_BILL_HOLDS_COPY as COPY } from "@/components/reconcile/ReconcileBillHolds/ReconcileBillHolds.copy";
import { formatIsoMonthName } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import type { NamedBillHold } from "@/lib/reconciliation/month-bills";

export interface ReconcileBillHoldsProps {
  holds: NamedBillHold[];
  /** The month has closed, so its accounts held the cash then. */
  isClosed?: boolean;
}

/** What each account holds for Bills and for which month, a line each. */
export function ReconcileBillHolds({
  holds,
  isClosed = false,
}: ReconcileBillHoldsProps) {
  const words = isClosed ? COPY.held : COPY.holds;
  return holds.map(({ accountId, accountName, amount, month }) => (
    <p key={accountId} className="text-xs text-muted-foreground wrap-anywhere">
      {words({
        account: accountName,
        amount: formatCurrency(amount),
        month: formatIsoMonthName(month),
      })}
    </p>
  ));
}
