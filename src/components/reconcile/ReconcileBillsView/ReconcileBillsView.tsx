"use client";

import { ReconcileBillRow } from "@/components/reconcile/ReconcileBillsView/ReconcileBillRow";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { formatCalendarDayNoYear } from "@/lib/dates";
import type { AccountBills } from "@/lib/reconciliation/bill-groups";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";

export interface ReconcileBillsViewProps {
  accountBills: AccountBills[];
  /** What each edited input shows until its payment has it, by payment id. */
  editedAmounts?: Record<string, number | undefined>;
  onAmountChange: (
    payment: LedgerBillPayment,
    amount: number | undefined,
  ) => void;
  /** Focus entered the payment's input. */
  onEnter: (paymentId: string) => void;
  /** Focus left the payment's input. */
  onLeave: (paymentId: string) => void;
  /** Its failed save is to be tried again. */
  onRetry: (paymentId: string) => void;
  saves?: Record<string, FieldSave>;
}

/**
 * The Bill payments the month counts (#1291, design section 6), under the
 * account that keeps the cash for each, with the days that account covers.
 */
export function ReconcileBillsView({
  accountBills,
  editedAmounts = {},
  onAmountChange,
  onEnter,
  onLeave,
  onRetry,
  saves = {},
}: ReconcileBillsViewProps) {
  return (
    <section className="space-y-4">
      <h3 className="text-sm font-semibold">{COPY.heading}</h3>
      {accountBills.map(({ accountId, accountName, payments, window }) => {
        const days = {
          from: formatCalendarDayNoYear(window.from),
          to: formatCalendarDayNoYear(window.to),
        };
        return (
          <div key={accountId} className="space-y-3">
            <div>
              <h4 className="text-sm font-medium break-words">{accountName}</h4>
              <p className="text-xs text-muted-foreground">
                {payments.length === 0
                  ? COPY.noneDueIn(days)
                  : COPY.dueIn(days)}
              </p>
            </div>
            {payments.length > 0 && (
              <ul aria-label={accountName} className="space-y-3">
                {payments.map((payment) => (
                  <ReconcileBillRow
                    key={payment.id}
                    amount={
                      payment.id in editedAmounts
                        ? editedAmounts[payment.id]
                        : payment.amount
                    }
                    onAmountChange={(amount) => {
                      onAmountChange(payment, amount);
                    }}
                    onEnter={() => {
                      onEnter(payment.id);
                    }}
                    onLeave={() => {
                      onLeave(payment.id);
                    }}
                    onRetry={() => {
                      onRetry(payment.id);
                    }}
                    payment={payment}
                    save={saves[payment.id]}
                  />
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}
