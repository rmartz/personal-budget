"use client";

import { useId } from "react";

import { BILL_DETAIL_VIEW_COPY as COPY } from "@/components/bills/BillDetailView/BillDetailView.copy";
import { BillPaymentRow } from "@/components/bills/BillDetailView/BillPaymentRow";
import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal";
import { Card } from "@/components/ui/card";
import type { BillPaymentRecord } from "@/lib/bills/bill-entry";

export interface BillPaymentsProps {
  /** The Bill's Ledger failed to load, so its payments can't be edited. */
  hasLedgerError?: boolean;
  /** Absent until the Bill's Ledger is read. */
  onEdit?: (payment: BillPaymentRecord) => void;
  onSkip: (payment: BillPaymentRecord) => void;
  /** Latest first. */
  payments: BillPaymentRecord[];
}

/** A Bill's payments, as its Ledger has them, those to come first. */
export function BillPayments({
  hasLedgerError = false,
  onEdit,
  onSkip,
  payments,
}: BillPaymentsProps) {
  const headingId = useId();
  const swipeRow = useSwipeOpenRow();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        {COPY.paymentsTitle}
      </h2>
      {hasLedgerError && payments.length > 0 && (
        <p role="alert" className="text-sm text-destructive">
          {COPY.paymentsReadOnly}
        </p>
      )}
      {payments.length === 0 ? (
        <p className="text-sm text-muted-foreground">{COPY.noPayments}</p>
      ) : (
        <Card className="overflow-hidden py-0">
          <ul aria-labelledby={headingId} className="divide-y text-sm">
            {payments.map((payment) => (
              <BillPaymentRow
                key={payment.id}
                onEdit={
                  onEdit === undefined
                    ? undefined
                    : () => {
                        onEdit(payment);
                      }
                }
                onSkip={() => {
                  onSkip(payment);
                }}
                payment={payment}
                swipe={swipeRow(payment.id)}
              />
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
