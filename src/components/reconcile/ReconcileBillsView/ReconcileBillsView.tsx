"use client";

import { ReconcileBillRow } from "@/components/reconcile/ReconcileBillsView/ReconcileBillRow";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { formatIsoMonthName } from "@/lib/dates";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import {
  type InputFieldKey,
  paidBillKey,
} from "@/lib/reconciliation/input-fields";
import type { MonthBill } from "@/lib/reconciliation/month-bills";

export interface ReconcileBillsViewProps {
  bills: MonthBill[];
  /** What each edited input shows until its payment has it, by payment id. */
  editedAmounts?: Record<string, number | undefined>;
  /** How each input of the month is saving, by field key: the Paid marks. */
  fieldSaves?: Record<InputFieldKey, FieldSave>;
  /** `YYYY-MM` */
  month: string;
  onAmountChange: (
    payment: LedgerBillPayment,
    amount: number | undefined,
  ) => void;
  /** Focus left the payment's input. */
  onLeave: (paymentId: string) => void;
  /** A payment was marked paid, or unmarked (#1352). */
  onPaidChange: (payment: LedgerBillPayment, isPaid: boolean) => void;
  /** Its amount's failed save is to be tried again. */
  onRetry: (paymentId: string) => void;
  /** Resends the month's failed edits, Paid marks among them. */
  onRetrySave?: () => void;
  /** How each amount is saving, by payment id. */
  saves?: Record<string, FieldSave>;
}

/**
 * The month's Bill payments, from its 1st through its last day, each Bill
 * once. One marked paid keeps its place, muted.
 */
export function ReconcileBillsView({
  bills,
  editedAmounts = {},
  fieldSaves = {},
  month,
  onAmountChange,
  onLeave,
  onPaidChange,
  onRetry,
  onRetrySave,
  saves = {},
}: ReconcileBillsViewProps) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold">{COPY.heading}</h3>
        <p className="text-xs text-muted-foreground">
          {COPY.heldInFull({ month: formatIsoMonthName(month) })}
        </p>
        <p className="text-xs text-muted-foreground">{COPY.paidMeaning}</p>
      </div>
      <ul aria-label={COPY.heading} className="space-y-2">
        {bills.map((bill) => (
          <ReconcileBillRow
            key={bill.billId}
            bill={bill}
            onPaidChange={onPaidChange}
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
              // One mark for the row: its amount's save comes first, since a
              // failed Paid mark also has the month's toast.
              onRetry: () => {
                if (saves[payment.id] === undefined) onRetrySave?.();
                else onRetry(payment.id);
              },
              save: saves[payment.id] ?? fieldSaves[paidBillKey(payment.id)],
            })}
          />
        ))}
      </ul>
    </section>
  );
}
