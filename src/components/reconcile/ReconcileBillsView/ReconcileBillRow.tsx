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
 * Each payment has its own Paid checkbox (#1352): beside its amount, or before
 * the details on a phone, so it adds no line to the row.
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
  const paidBoxOf = (payment: PlacedBillPayment, isCompact = false) => (
    <ReconcileBillPaid
      day={formatCalendarDayNoYear(payment.date)}
      isCompact={isCompact}
      payment={payment}
      onPaidChange={(isPaid) => {
        onPaidChange(payment, isPaid);
      }}
    />
  );
  return payments.length === 1 ? (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="col-span-2 min-w-0 sm:col-span-1 sm:self-end">
        <ReconcileBillName bill={bill} />
      </div>
      <div className="flex items-center gap-3 sm:col-start-3 sm:row-span-2 sm:row-start-1">
        {amountOf(first)}
      </div>
      <div className="sm:col-start-2 sm:row-span-2 sm:row-start-1">
        {paidBoxOf(first)}
      </div>
      <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-1 sm:self-start">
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
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:pl-4">
              <ReconcileBillDetail
                parts={[formatCalendarDayNoYear(payment.date)]}
              />
              {paidBoxOf(payment, true)}
            </div>
            {amountOf(payment)}
          </li>
        ))}
      </ul>
    </li>
  );
}
