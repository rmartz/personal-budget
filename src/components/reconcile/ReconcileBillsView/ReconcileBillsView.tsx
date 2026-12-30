"use client";

import { OtherMonthBills } from "@/components/reconcile/ReconcileBillsView/OtherMonthBills";
import { ReconcileBillRow } from "@/components/reconcile/ReconcileBillsView/ReconcileBillRow";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { formatIsoMonthName, shiftIsoMonth } from "@/lib/dates";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import type { MonthBills } from "@/lib/reconciliation/month-bills";

export interface ReconcileBillsViewProps extends MonthBills {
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
 * once. Those of the months around it that the figures count are apart, since
 * they aren't closed with this month.
 */
export function ReconcileBillsView({
  bills,
  earlier,
  editedAmounts = {},
  month,
  onAmountChange,
  onLeave,
  onRetry,
  saves = {},
  upcoming,
}: ReconcileBillsViewProps) {
  return (
    <div className="space-y-4">
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">{COPY.heading}</h3>
        {bills.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {COPY.noneDueIn({ month: formatIsoMonthName(month) })}
          </p>
        ) : (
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
        )}
      </section>
      {earlier.length > 0 && (
        <OtherMonthBills
          bills={earlier}
          dueIn={shiftIsoMonth(month, -1)}
          heading={COPY.earlierHeading}
          month={month}
        />
      )}
      {upcoming.length > 0 && (
        <OtherMonthBills
          bills={upcoming}
          dueIn={shiftIsoMonth(month, 1)}
          heading={COPY.upcomingHeading}
          month={month}
        />
      )}
    </div>
  );
}
