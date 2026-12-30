"use client";

import {
  ReconcileBillAmount,
  type ReconcileBillAmountProps,
} from "@/components/reconcile/ReconcileBillsView/ReconcileBillAmount";
import {
  ReconcileBillDetail,
  ReconcileBillName,
} from "@/components/reconcile/ReconcileBillsView/ReconcileBillHeading";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { formatCalendarDayNoYear } from "@/lib/dates";
import type {
  MonthBill,
  MonthBillPayment,
} from "@/lib/reconciliation/month-bills";

export interface ReconcileBillRowProps {
  /** What a payment's amount needs besides the payment and its day. */
  amountProps: (
    payment: MonthBillPayment,
  ) => Omit<ReconcileBillAmountProps, "day" | "payment">;
  bill: MonthBill;
}

const ROW = "flex items-center gap-3";

/**
 * A Bill and what it pays in the month: one line when it is due once, else a
 * heading with a line for each due date.
 */
export function ReconcileBillRow({ amountProps, bill }: ReconcileBillRowProps) {
  const { accountName, ledgerName, payments } = bill;
  const [first] = payments;
  if (first === undefined) return null;
  const note = (payment: MonthBillPayment) =>
    payment.isInBalance ? COPY.inBalance : undefined;
  const amountOf = (payment: MonthBillPayment) => (
    <ReconcileBillAmount
      day={formatCalendarDayNoYear(payment.date)}
      payment={payment}
      {...amountProps(payment)}
    />
  );
  return payments.length === 1 ? (
    <li className={ROW}>
      <div className="min-w-0 flex-1">
        <ReconcileBillName bill={bill} />
        <ReconcileBillDetail
          parts={[
            formatCalendarDayNoYear(first.date),
            ledgerName,
            accountName,
            note(first),
          ]}
        />
      </div>
      {amountOf(first)}
    </li>
  ) : (
    <li>
      <ReconcileBillName bill={bill} />
      <ReconcileBillDetail parts={[ledgerName, accountName]} />
      <ul aria-label={bill.name} className="mt-1 space-y-1">
        {payments.map((payment) => (
          <li key={payment.id} className={ROW}>
            <div className="min-w-0 flex-1 sm:pl-4">
              <ReconcileBillDetail
                parts={[formatCalendarDayNoYear(payment.date), note(payment)]}
              />
            </div>
            {amountOf(payment)}
          </li>
        ))}
      </ul>
    </li>
  );
}
