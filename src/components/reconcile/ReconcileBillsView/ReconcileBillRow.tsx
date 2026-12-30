"use client";

import {
  ReconcileBillAmount,
  type ReconcileBillAmountProps,
} from "@/components/reconcile/ReconcileBillsView/ReconcileBillAmount";
import { ReconcileBillDetail } from "@/components/reconcile/ReconcileBillsView/ReconcileBillDetail";
import { ReconcileBillName } from "@/components/reconcile/ReconcileBillsView/ReconcileBillName";
import { ReconcileBillPaid } from "@/components/reconcile/ReconcileBillsView/ReconcileBillPaid";
import { formatCalendarDayNoYear } from "@/lib/dates";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import type { MonthBill } from "@/lib/reconciliation/month-bills";

export interface ReconcileBillRowProps {
  /** What a payment's amount needs besides the payment and its day. */
  amountProps: (
    payment: PlacedBillPayment,
  ) => Omit<ReconcileBillAmountProps, "day" | "payment">;
  bill: MonthBill;
  onPaidChange: (payment: PlacedBillPayment, isPaid: boolean) => void;
}

/**
 * A Bill and what it pays in the month: its name and amount, then its details,
 * when it is due once, else a heading with a line for each due date. The
 * details run under the amount on a phone, where the name's column is narrow.
 * Each payment has its own Paid checkbox (#1352).
 */
export function ReconcileBillRow({
  amountProps,
  bill,
  onPaidChange,
}: ReconcileBillRowProps) {
  const { accountName, ledgerName, payments } = bill;
  const [first] = payments;
  if (first === undefined) return null;
  const amountOf = (payment: PlacedBillPayment) => (
    <ReconcileBillAmount
      day={formatCalendarDayNoYear(payment.date)}
      payment={payment}
      {...amountProps(payment)}
    />
  );
  const paidBoxOf = (payment: PlacedBillPayment) => (
    <ReconcileBillPaid
      day={formatCalendarDayNoYear(payment.date)}
      payment={payment}
      onPaidChange={(isPaid) => {
        onPaidChange(payment, isPaid);
      }}
    />
  );
  return payments.length === 1 ? (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
      <div className="min-w-0 sm:self-end">
        <ReconcileBillName bill={bill} />
      </div>
      <div className="flex items-center gap-3 sm:row-span-2">
        {amountOf(first)}
      </div>
      <div className="col-span-2 flex min-w-0 items-center gap-3 sm:col-span-1 sm:self-start">
        {paidBoxOf(first)}
        <ReconcileBillDetail
          parts={[formatCalendarDayNoYear(first.date), ledgerName, accountName]}
        />
      </div>
    </li>
  ) : (
    <li>
      <ReconcileBillName bill={bill} />
      <ReconcileBillDetail parts={[ledgerName, accountName]} />
      <ul aria-label={bill.name} className="mt-1 space-y-1">
        {payments.map((payment) => (
          <li key={payment.id} className="flex items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 sm:pl-4">
              {paidBoxOf(payment)}
              <ReconcileBillDetail
                parts={[formatCalendarDayNoYear(payment.date)]}
              />
            </div>
            {amountOf(payment)}
          </li>
        ))}
      </ul>
    </li>
  );
}
