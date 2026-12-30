"use client";

import { ReconcileBillRow } from "@/components/reconcile/ReconcileBillsView/ReconcileBillRow";
import { RECONCILE_BILLS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileBillsView/ReconcileBillsView.copy";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import type { FieldSave } from "@/lib/reconciliation/input-draft-status";
import {
  type InputFieldKey,
  paidBillKey,
} from "@/lib/reconciliation/input-fields";
import type { MonthBill } from "@/lib/reconciliation/month-bills";
import type { NearbyHold } from "@/lib/reconciliation/reconciliation-types";

export interface ReconcileBillsViewProps {
  bills: MonthBill[];
  /** The Bills due just outside the month, listed apart (#1360). */
  nearbyBills?: MonthBill[];
  /** What the plan holds for each of their payments, by payment id. */
  nearbyHeld?: Record<string, NearbyHold>;
  /** What each edited input shows until its payment has it, by payment id. */
  editedAmounts?: Record<string, number | undefined>;
  /** How each input of the month is saving, by field key: the Paid marks. */
  fieldSaves?: Record<InputFieldKey, FieldSave>;
  onAmountChange: (
    payment: LedgerBillPayment,
    amount: number | undefined,
  ) => void;
  /** Focus left the payment's input. */
  onLeave: (paymentId: string) => void;
  /** A payment's Paid box was checked or unchecked (#1352). */
  onPaidChange: (payment: PlacedBillPayment, isPaid: boolean) => void;
  /** Its amount's failed save is to be tried again. */
  onRetry: (paymentId: string) => void;
  /** Resends the month's failed edits, Paid marks among them. */
  onRetrySave?: () => void;
  /** How each amount is saving, by payment id. */
  saves?: Record<string, FieldSave>;
}

/**
 * The month's Bill payments, from its 1st through its last day, each Bill
 * once. A paid one keeps its place, muted. Those due just outside the month are
 * in a list of their own (#1360).
 */
export function ReconcileBillsView({
  bills,
  editedAmounts = {},
  fieldSaves = {},
  nearbyBills = [],
  nearbyHeld,
  onAmountChange,
  onLeave,
  onPaidChange,
  onRetry,
  onRetrySave,
  saves = {},
}: ReconcileBillsViewProps) {
  const lists = [
    { bills, heading: COPY.heading, hints: [COPY.holdsUntilPaid] },
    {
      bills: nearbyBills,
      heading: COPY.nearbyHeading,
      held: nearbyHeld,
      // The first list explains the Paid boxes.
      hints:
        bills.length === 0
          ? [COPY.nearbyHint, COPY.holdsUntilPaid]
          : [COPY.nearbyHint],
    },
  ].filter((list) => list.bills.length > 0);
  return (
    <>
      {lists.map((list) => (
        <section key={list.heading} className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold">{list.heading}</h3>
            {list.hints.map((hint) => (
              <p key={hint} className="text-xs text-muted-foreground">
                {hint}
              </p>
            ))}
          </div>
          <ul aria-label={list.heading} className="space-y-2">
            {list.bills.map((bill) => (
              <ReconcileBillRow
                key={bill.billId}
                bill={bill}
                held={list.held}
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
                  save:
                    saves[payment.id] ?? fieldSaves[paidBillKey(payment.id)],
                })}
              />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
