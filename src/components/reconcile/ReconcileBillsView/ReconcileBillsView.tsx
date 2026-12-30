"use client";

import { ReconcileBillRow } from "@/components/reconcile/ReconcileBillsView/ReconcileBillRow";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { UpcomingBills } from "@/components/reconcile/ReconcileBillsView/UpcomingBills";
import { formatIsoMonthName, shiftIsoMonth } from "@/lib/dates";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import type { MonthBill } from "@/lib/reconciliation/month-bills";

export interface ReconcileBillsViewProps {
  /** The month's Bills, each with its payments due in it. */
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
  /** Next month's Bills that the month's figures count. */
  upcomingBills: MonthBill[];
}

/**
 * The month's Bill payments, from its 1st through its last day, each Bill
 * once. Next month's that the figures count are apart, since they aren't
 * closed with this month.
 */
export function ReconcileBillsView({
  bills,
  editedAmounts = {},
  month,
  onAmountChange,
  onLeave,
  onRetry,
  saves = {},
  upcomingBills,
}: ReconcileBillsViewProps) {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold">{COPY.heading}</h3>
          {bills.some(({ payments }) =>
            payments.some(({ isInBalance }) => isInBalance),
          ) && (
            <p className="text-xs text-muted-foreground">
              {COPY.inBalanceNote}
            </p>
          )}
        </div>
        {bills.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {COPY.noneDueIn({ month: formatIsoMonthName(month) })}
          </p>
        ) : (
          <ul aria-label={COPY.heading} className="space-y-3">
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
      {upcomingBills.length > 0 && (
        <UpcomingBills
          bills={upcomingBills}
          month={month}
          upcomingMonth={shiftIsoMonth(month, 1)}
        />
      )}
    </div>
  );
}
