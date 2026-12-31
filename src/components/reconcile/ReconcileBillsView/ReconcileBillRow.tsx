"use client";

import {
  AMOUNT_ASIDE_CLASS,
  AMOUNT_WIDTH_CLASS,
  SAVE_MARK_CLASS,
} from "@/components/reconcile/amount-row-columns";
import {
  ReconcileBillAmount,
  type ReconcileBillAmountProps,
} from "@/components/reconcile/ReconcileBillsView/ReconcileBillAmount";
import { ReconcileBillCostNote } from "@/components/reconcile/ReconcileBillsView/ReconcileBillCostNote";
import { ReconcileBillDetail } from "@/components/reconcile/ReconcileBillsView/ReconcileBillDetail";
import { ReconcileBillName } from "@/components/reconcile/ReconcileBillsView/ReconcileBillName";
import { ReconcileBillPaid } from "@/components/reconcile/ReconcileBillsView/ReconcileBillPaid";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import { formatCalendarDayNoYear } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import type { MonthBill } from "@/lib/reconciliation/month-bills";
import type { NearbyHold } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";
import { cn } from "@/lib/utils";

export interface ReconcileBillRowProps {
  /** What a payment's amount needs besides the payment and its day. */
  amountProps: (
    payment: PlacedBillPayment,
  ) => Omit<ReconcileBillAmountProps, "day" | "payment">;
  bill: MonthBill;
  /** What the plan holds for each payment, by its id, where it may be less. */
  held?: Record<string, NearbyHold>;
  onPaidChange: (payment: PlacedBillPayment, isPaid: boolean) => void;
}

/** What is held of a payment, and where the rest of its money is. */
function partlyHeldText(
  { amount: heldAmount, invested = 0 }: NearbyHold,
  amount: number,
): string {
  const held = formatCurrency(heldAmount);
  const notCovered = toCents(amount - heldAmount - invested);
  if (invested === 0) {
    return COPY.partlyHeld.notCovered({
      held,
      notCovered: formatCurrency(notCovered),
    });
  }
  return notCovered > 0
    ? COPY.partlyHeld.investedAndNotCovered({
        held,
        invested: formatCurrency(invested),
        notCovered: formatCurrency(notCovered),
      })
    : COPY.partlyHeld.invested({ held, invested: formatCurrency(invested) });
}

/**
 * A Bill and what it pays in the month: its name and amount on one line, then
 * its details, when it is due once, else a heading with a line for each due
 * date. The details run under the amount on a phone, where the name's column is
 * narrow.
 * Each payment has its own Paid checkbox (#1352): beside its amount, or before
 * the details on a phone, so it adds no line to the row. A varying Bill's can
 * have a line under it that asks for its actual cost (#1375).
 */
export function ReconcileBillRow({
  amountProps,
  bill,
  held = {},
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
  const partlyHeldOf = ({ amount, id, isPaid }: PlacedBillPayment) => {
    const own = held[id];
    return (
      !isPaid &&
      own !== undefined &&
      own.amount < amount && (
        <p className="text-xs">{partlyHeldText(own, amount)}</p>
      )
    );
  };
  const costNoteOf = (payment: PlacedBillPayment) => {
    if (payment.isFixed) return null;
    const { isEdited, onAmountChange, onLeave } = amountProps(payment);
    return (
      <ReconcileBillCostNote
        // Another month's payment starts without the space this one's kept.
        key={payment.id}
        day={formatCalendarDayNoYear(payment.date)}
        isEdited={isEdited}
        payment={payment}
        onConfirm={() => {
          // Saved at once, as entering the same figure and leaving would be.
          onAmountChange(payment.amount);
          onLeave();
        }}
      />
    );
  };
  return payments.length === 1 ? (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="col-span-2 min-w-0 sm:col-span-1">
        <ReconcileBillName bill={bill} />
      </div>
      <div className="flex items-center gap-3 sm:col-start-3 sm:row-start-1">
        {amountOf(first)}
      </div>
      <div className="sm:col-start-2 sm:row-start-1">{paidBoxOf(first)}</div>
      <div className="col-span-2 min-w-0 sm:col-start-1">
        <ReconcileBillDetail
          parts={[formatCalendarDayNoYear(first.date), ledgerName, accountName]}
        />
        {partlyHeldOf(first)}
      </div>
      <div className="col-span-full">{costNoteOf(first)}</div>
    </li>
  ) : (
    <li>
      <ReconcileBillName bill={bill} />
      <ReconcileBillDetail parts={[ledgerName, accountName]} />
      {/* A phone's dated lines have no room for the word beside each box, so
          it stands once above them. Each box has its own full name. */}
      <div
        aria-hidden
        className="flex gap-3 text-xs text-muted-foreground sm:hidden"
      >
        <span className="flex-1 text-right">{COPY.paidLabel}</span>
        <span className={cn(AMOUNT_WIDTH_CLASS, "shrink-0")} />
        <span className={AMOUNT_ASIDE_CLASS} />
        <span className={SAVE_MARK_CLASS} />
      </div>
      <ul aria-label={bill.name} className="mt-1 space-y-1">
        {payments.map((payment) => (
          <li key={payment.id}>
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:pl-4">
                <ReconcileBillDetail
                  parts={[formatCalendarDayNoYear(payment.date)]}
                />
                {paidBoxOf(payment, true)}
              </div>
              {amountOf(payment)}
            </div>
            <div className="sm:pl-4">{partlyHeldOf(payment)}</div>
            {costNoteOf(payment)}
          </li>
        ))}
      </ul>
    </li>
  );
}
