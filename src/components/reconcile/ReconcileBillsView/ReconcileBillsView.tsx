"use client";

import { ReconcileBillRow } from "@/components/reconcile/ReconcileBillsView/ReconcileBillRow";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { formatIsoMonthName } from "@/lib/dates";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import type { MonthBill } from "@/lib/reconciliation/month-bills";

export interface ReconcileBillsViewProps {
  bills: MonthBill[];
  /** What each edited input shows until its payment has it, by payment id. */
  editedAmounts?: Record<string, number | undefined>;
  /** `YYYY-MM` */
  month: string;
  onAmountChange: (
    payment: LedgerBillPayment,
    amount: number | undefined,
  ) => void;
  /** Focus left the payment's input. */
  onLeave: (paymentId: string) => void;
  /** Its failed save is to be tried again. */
  onRetry: (paymentId: string) => void;
  saves?: Record<string, FieldSave>;
}

/**
 * The month's Bill payments, from its 1st through its last day, each Bill
 * once.
 */
export function ReconcileBillsView({
  bills,
  editedAmounts = {},
  month,
  onAmountChange,
  onLeave,
  onRetry,
  saves = {},
}: ReconcileBillsViewProps) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold">{COPY.heading}</h3>
        <p className="text-xs text-muted-foreground">
          {COPY.heldInFull({ month: formatIsoMonthName(month) })}
        </p>
      </div>
      <ul aria-label={COPY.heading} className="space-y-2">
        {bills.map((bill) => (
          <ReconcileBillRow
            key={bill.billId}
            bill={bill}
            amountProps={(payment) => ({
              amount:
                payment.id in editedAmounts
                  ? editedAmounts[payment.id]
                  : payment.amount,
              isEdited: payment.id in editedAmounts,
              onAmountChange: (amount) => {
                onAmountChange(payment, amount);
              },
              onLeave: () => {
                onLeave(payment.id);
              },
              onRetry: () => {
                onRetry(payment.id);
              },
              save: saves[payment.id],
            })}
          />
        ))}
      </ul>
    </section>
  );
}
